import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface FacebookPostRequest {
  insight_id?: string;
  preview_id?: string;
  fixture_id?: number;
  scheduled_for?: string;
  custom_message?: string;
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

    const requestData: FacebookPostRequest = await req.json();
    const { insight_id, preview_id, fixture_id, scheduled_for, custom_message } = requestData;

    let postContent = custom_message || "";
    let imageUrl = null;
    let insightId = insight_id;

    if (preview_id || fixture_id) {
      let preview;
      if (preview_id) {
        const { data } = await supabase
          .from("match_preview_data")
          .select("*")
          .eq("id", preview_id)
          .single();
        preview = data;
      } else if (fixture_id) {
        const { data } = await supabase
          .from("match_preview_data")
          .select("*")
          .eq("fixture_id", fixture_id)
          .single();
        preview = data;
      }

      if (!preview) {
        throw new Error("Match preview not found");
      }

      postContent = preview.preview_content;
      imageUrl = preview.preview_image_url;

      const { data: insight } = await supabase
        .from("news_insights")
        .select("id")
        .eq("title", preview.preview_title)
        .maybeSingle();

      insightId = insight?.id || null;
    } else if (insight_id) {
      const { data: insight, error: insightError } = await supabase
        .from("news_insights")
        .select("*")
        .eq("id", insight_id)
        .maybeSingle();

      if (insightError || !insight) {
        throw new Error(`Insight not found: ${insight_id}`);
      }

      imageUrl = insight.image_url;

      if (!custom_message) {
        if (insight.content.includes('#')) {
          postContent = insight.content;
        } else {
          const { data: template } = await supabase
            .from("social_media_templates")
            .select("*")
            .eq("platform", "facebook")
            .eq("is_active", true)
            .limit(1)
            .maybeSingle();

          if (template) {
            postContent = template.content_template
              .replace(/{{headline}}/g, insight.title)
              .replace(/{{summary}}/g, truncateText(insight.content, 300))
              .replace(/{{betting_tip}}/g, extractBettingTip(insight.content))
              .replace(/{{app_link}}/g, "https://puntleague.app")
              .replace(
                /{{hashtags}}/g,
                (template.default_hashtags || []).map(tag => tag.startsWith('#') ? tag : '#' + tag).slice(0, 6).join(" ")
              );

            if (!postContent.includes('#')) {
              const hashtags = (template.default_hashtags || ['Betting', 'SportsBetting', 'UK', 'BettingTips'])
                .map(tag => tag.startsWith('#') ? tag : '#' + tag)
                .slice(0, 6)
                .join(' ');
              postContent = postContent + '\n\n' + hashtags;
            }
          } else {
            postContent = insight.content;
          }
        }
      }
    }

    if (!postContent) {
      throw new Error("No content available for posting");
    }

    // Get Facebook credentials
    const { data: fbCreds, error: credsError } = await supabase
      .from("social_media_credentials")
      .select("*")
      .eq("platform", "facebook")
      .eq("is_active", true)
      .maybeSingle();

    if (credsError || !fbCreds) {
      throw new Error("No active Facebook credentials found");
    }

    // Create social media post record
    const { data: socialPost, error: postError } = await supabase
      .from("social_media_posts")
      .insert({
        insight_id: insightId,
        platform: "facebook",
        credential_id: fbCreds.id,
        post_type: imageUrl ? "image" : "link",
        content: postContent,
        link_url: "https://puntleague.app",
        media_urls: imageUrl ? [imageUrl] : [],
        scheduled_for: scheduled_for || new Date().toISOString(),
        status: scheduled_for ? "scheduled" : "publishing",
      })
      .select()
      .single();

    if (postError) {
      throw new Error(`Failed to create social post: ${postError.message}`);
    }

    // If scheduled for later, don't post now
    if (scheduled_for && new Date(scheduled_for) > new Date()) {
      return new Response(
        JSON.stringify({
          success: true,
          post_id: socialPost.id,
          status: "scheduled",
          scheduled_for,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Post to Facebook immediately
    const fbPageId = fbCreds.page_id;
    const fbAccessToken = fbCreds.access_token;

    let fbResponse;
    if (imageUrl) {
      fbResponse = await fetch(
        `https://graph.facebook.com/v18.0/${fbPageId}/photos`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: postContent,
            url: imageUrl,
            access_token: fbAccessToken,
          }),
        }
      );
    } else {
      fbResponse = await fetch(
        `https://graph.facebook.com/v18.0/${fbPageId}/feed`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: postContent,
            link: "https://puntleague.app",
            access_token: fbAccessToken,
          }),
        }
      );
    }

    if (!fbResponse.ok) {
      const error = await fbResponse.json();

      // Update post as failed
      await supabase
        .from("social_media_posts")
        .update({
          status: "failed",
          error_message: JSON.stringify(error),
        })
        .eq("id", socialPost.id);

      // Log failure
      await supabase.from("post_failures").insert({
        post_id: socialPost.id,
        platform: "facebook",
        error_type: error.error?.type || "api_error",
        error_message: error.error?.message || "Unknown error",
        error_details: error,
      });

      throw new Error(`Facebook API error: ${JSON.stringify(error)}`);
    }

    const fbData = await fbResponse.json();

    // Update post with Facebook post ID
    await supabase
      .from("social_media_posts")
      .update({
        status: "published",
        published_at: new Date().toISOString(),
        platform_post_id: fbData.id,
        platform_post_url: `https://facebook.com/${fbData.id}`,
      })
      .eq("id", socialPost.id);

    // Create analytics record
    await supabase.from("social_post_analytics").insert({
      post_id: socialPost.id,
      recorded_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({
        success: true,
        post_id: socialPost.id,
        facebook_post_id: fbData.id,
        facebook_url: `https://facebook.com/${fbData.id}`,
        status: "published",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error posting to Facebook:", error);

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

// Helper functions

function truncateText(text: string, maxLength: number): string {
  if (!text) return "";
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength).trim() + "...";
}

function extractBettingTip(content: string): string {
  // Try to find a betting tip in the content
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

  // If no specific tip found, return last paragraph
  const paragraphs = content.split("\n\n").filter((p) => p.trim());
  if (paragraphs.length > 0) {
    return paragraphs[paragraphs.length - 1].substring(0, 150);
  }

  return "Check out this betting analysis!";
}