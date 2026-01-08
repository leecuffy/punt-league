import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SocialMediaPostRequest {
  insight_id: string;
  platforms: string[]; // ['facebook', 'twitter', 'instagram']
  scheduled_for?: string;
  priority?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseKey);

    const requestData: SocialMediaPostRequest = await req.json();
    const {
      insight_id,
      platforms,
      scheduled_for,
      priority = 5,
    } = requestData;

    // Validate platforms
    const validPlatforms = [
      "facebook",
      "twitter",
      "instagram",
      "linkedin",
      "reddit",
    ];
    const invalidPlatforms = platforms.filter(
      (p) => !validPlatforms.includes(p)
    );
    if (invalidPlatforms.length > 0) {
      throw new Error(`Invalid platforms: ${invalidPlatforms.join(", ")}`);
    }

    // Get the insight
    const { data: insight, error: insightError } = await supabase
      .from("news_insights")
      .select("*")
      .eq("id", insight_id)
      .maybeSingle();

    if (insightError || !insight) {
      throw new Error(`Insight not found: ${insight_id}`);
    }

    // Create publishing queue entry
    const { data: queueEntry, error: queueError } = await supabase
      .from("publishing_queue")
      .insert({
        insight_id,
        platforms: platforms,
        priority,
        scheduled_for: scheduled_for || new Date().toISOString(),
        status: scheduled_for ? "queued" : "processing",
      })
      .select()
      .single();

    if (queueError) {
      throw new Error(`Failed to create queue entry: ${queueError.message}`);
    }

    // If scheduled for future, just return
    if (scheduled_for && new Date(scheduled_for) > new Date()) {
      return new Response(
        JSON.stringify({
          success: true,
          queue_id: queueEntry.id,
          status: "queued",
          scheduled_for,
          platforms,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Post to all platforms immediately
    const results = await Promise.allSettled(
      platforms.map((platform) =>
        postToPlatform(supabase, insight, platform, queueEntry.id)
      )
    );

    const successfulPlatforms: string[] = [];
    const failedPlatforms: string[] = [];
    const postIds: Record<string, string> = {};

    results.forEach((result, index) => {
      const platform = platforms[index];
      if (result.status === "fulfilled" && result.value.success) {
        successfulPlatforms.push(platform);
        postIds[platform] = result.value.post_id;
      } else {
        failedPlatforms.push(platform);
      }
    });

    // Update queue entry
    await supabase
      .from("publishing_queue")
      .update({
        status: failedPlatforms.length === 0 ? "completed" : "failed",
        processed_at: new Date().toISOString(),
        successful_platforms: successfulPlatforms,
        failed_platforms: failedPlatforms,
        post_ids: postIds,
      })
      .eq("id", queueEntry.id);

    return new Response(
      JSON.stringify({
        success: successfulPlatforms.length > 0,
        queue_id: queueEntry.id,
        successful_platforms: successfulPlatforms,
        failed_platforms: failedPlatforms,
        post_ids: postIds,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error posting to social media:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

async function postToPlatform(
  supabase: any,
  insight: any,
  platform: string,
  queueId: string
): Promise<{ success: boolean; post_id?: string; error?: string }> {
  try {
    // Get credentials
    const { data: creds, error: credsError } = await supabase
      .from("social_media_credentials")
      .select("*")
      .eq("platform", platform)
      .eq("is_active", true)
      .maybeSingle();

    if (credsError || !creds) {
      throw new Error(`No active ${platform} credentials`);
    }

    // Get template
    const { data: template, error: templateError } = await supabase
      .from("social_media_templates")
      .select("*")
      .eq("platform", platform)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (templateError || !template) {
      throw new Error(`No active ${platform} template`);
    }

    // Format content
    const content = formatContent(insight, template);

    // Create social post record
    const { data: socialPost, error: postError } = await supabase
      .from("social_media_posts")
      .insert({
        insight_id: insight.id,
        platform,
        credential_id: creds.id,
        post_type: "link",
        content,
        link_url: "https://puntleague.app",
        status: "publishing",
      })
      .select()
      .single();

    if (postError) {
      throw new Error(`Failed to create post: ${postError.message}`);
    }

    // Post based on platform
    let platformResponse;
    if (platform === "facebook") {
      platformResponse = await postToFacebook(
        creds,
        content,
        "https://puntleague.app"
      );
    } else if (platform === "twitter") {
      platformResponse = await postToTwitter(
        creds,
        content,
        "https://puntleague.app"
      );
    } else if (platform === "instagram") {
      platformResponse = await postToInstagram(
        creds,
        content,
        "https://puntleague.app"
      );
    } else {
      throw new Error(`Platform ${platform} not yet implemented`);
    }

    // Update post with platform response
    await supabase
      .from("social_media_posts")
      .update({
        status: "published",
        published_at: new Date().toISOString(),
        platform_post_id: platformResponse.id,
        platform_post_url: platformResponse.url,
      })
      .eq("id", socialPost.id);

    return { success: true, post_id: socialPost.id };
  } catch (error) {
    // Log failure
    await supabase.from("post_failures").insert({
      queue_id: queueId,
      platform,
      error_type: "api_error",
      error_message: error.message,
      error_details: { error: error.toString() },
    });

    return { success: false, error: error.message };
  }
}

function formatContent(insight: any, template: any): string {
  let content = template.content_template
    .replace(/{{headline}}/g, insight.title)
    .replace(
      /{{summary}}/g,
      insight.summary || truncateText(insight.content, 300)
    )
    .replace(/{{betting_tip}}/g, extractBettingTip(insight.content))
    .replace(/{{app_link}}/g, "https://puntleague.app")
    .replace(
      /{{hashtags}}/g,
      (template.default_hashtags || []).slice(0, 5).join(" ")
    );

  // Trim to platform max length
  if (template.max_length && content.length > template.max_length) {
    content = content.substring(0, template.max_length - 3) + "...";
  }

  return content;
}

async function postToFacebook(
  creds: any,
  message: string,
  link: string
): Promise<{ id: string; url: string }> {
  const response = await fetch(
    `https://graph.facebook.com/v18.0/${creds.page_id}/feed`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        link,
        access_token: creds.access_token,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Facebook error: ${JSON.stringify(error)}`);
  }

  const data = await response.json();
  return {
    id: data.id,
    url: `https://facebook.com/${data.id}`,
  };
}

async function postToTwitter(
  creds: any,
  text: string,
  url: string
): Promise<{ id: string; url: string }> {
  // Twitter requires OAuth 1.0a or OAuth 2.0
  // This is a simplified version - in production, use proper OAuth signing
  const response = await fetch("https://api.twitter.com/2/tweets", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${creds.access_token}`,
    },
    body: JSON.stringify({
      text: `${text}\n\n${url}`,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Twitter error: ${JSON.stringify(error)}`);
  }

  const data = await response.json();
  return {
    id: data.data.id,
    url: `https://twitter.com/${creds.account_handle}/status/${data.data.id}`,
  };
}

async function postToInstagram(
  creds: any,
  caption: string,
  url: string
): Promise<{ id: string; url: string }> {
  // Instagram requires image URL
  // This is simplified - in production, need to create container first
  throw new Error("Instagram posting requires image upload - not yet implemented");
}

function truncateText(text: string, maxLength: number): string {
  if (!text) return "";
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength).trim() + "...";
}

function extractBettingTip(content: string): string {
  const tipMarkers = [
    "tip:",
    "recommendation:",
    "back",
    "value bet:",
    "puntleague tip:",
  ];

  const lines = content.split("\n");
  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    for (const marker of tipMarkers) {
      if (lowerLine.includes(marker)) {
        return line.trim();
      }
    }
  }

  const paragraphs = content.split("\n\n").filter((p) => p.trim());
  if (paragraphs.length > 0) {
    return paragraphs[paragraphs.length - 1].substring(0, 150);
  }

  return "Check out this betting analysis!";
}
