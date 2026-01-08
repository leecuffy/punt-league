import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get all queued posts that are ready to publish
    const { data: queuedPosts, error: queueError } = await supabase
      .from("publishing_queue")
      .select("*")
      .eq("status", "queued")
      .lte("scheduled_for", new Date().toISOString())
      .order("priority", { ascending: true })
      .order("scheduled_for", { ascending: true })
      .limit(20); // Process 20 at a time

    if (queueError) {
      throw new Error(`Failed to fetch queued posts: ${queueError.message}`);
    }

    if (!queuedPosts || queuedPosts.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No posts to process",
          processed: 0,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const results = [];

    // Process each queued post
    for (const post of queuedPosts) {
      // Skip if already exceeded retry count
      if (post.retry_count >= (post.max_retries || 3)) {
        continue;
      }

      try {
        // Mark as processing
        await supabase
          .from("publishing_queue")
          .update({ status: "processing" })
          .eq("id", post.id);

        // Get insight
        const { data: insight, error: insightError } = await supabase
          .from("news_insights")
          .select("*")
          .eq("id", post.insight_id)
          .maybeSingle();

        if (insightError || !insight) {
          throw new Error(`Insight not found: ${post.insight_id}`);
        }

        // Post to each platform
        const platformResults = await Promise.allSettled(
          post.platforms.map((platform: string) =>
            postToPlatform(supabase, insight, platform, post.id)
          )
        );

        const successfulPlatforms: string[] = [];
        const failedPlatforms: string[] = [];
        const postIds: Record<string, string> = {};

        platformResults.forEach((result, index) => {
          const platform = post.platforms[index];
          if (result.status === "fulfilled" && result.value.success) {
            successfulPlatforms.push(platform);
            if (result.value.post_id) {
              postIds[platform] = result.value.post_id;
            }
          } else {
            failedPlatforms.push(platform);
          }
        });

        // Update queue entry
        const newStatus =
          failedPlatforms.length === 0
            ? "completed"
            : successfulPlatforms.length > 0
            ? "completed"
            : "failed";

        await supabase
          .from("publishing_queue")
          .update({
            status: newStatus,
            processed_at: new Date().toISOString(),
            successful_platforms: successfulPlatforms,
            failed_platforms: failedPlatforms,
            post_ids: postIds,
          })
          .eq("id", post.id);

        results.push({
          queue_id: post.id,
          success: successfulPlatforms.length > 0,
          successful_platforms: successfulPlatforms,
          failed_platforms: failedPlatforms,
        });
      } catch (error) {
        // Update as failed and set retry
        const retryCount = (post.retry_count || 0) + 1;
        const nextRetry = new Date(Date.now() + Math.pow(2, retryCount) * 60000); // Exponential backoff

        await supabase
          .from("publishing_queue")
          .update({
            status: "queued",
            retry_count: retryCount,
            next_retry_at: nextRetry.toISOString(),
            error_details: { error: error.message, retry_count: retryCount },
          })
          .eq("id", post.id);

        results.push({
          queue_id: post.id,
          success: false,
          error: error.message,
          will_retry: retryCount < (post.max_retries || 3),
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: results.length,
        results,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error processing scheduled posts:", error);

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
    // Call the post-to-social-media function for single platform
    const functionUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/post-to-social-media`;

    const response = await fetch(functionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify({
        insight_id: insight.id,
        platforms: [platform],
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to post");
    }

    const result = await response.json();

    if (result.success && result.successful_platforms?.includes(platform)) {
      return {
        success: true,
        post_id: result.post_ids?.[platform],
      };
    } else {
      throw new Error(result.error || "Post failed");
    }
  } catch (error) {
    // Log failure
    await supabase.from("post_failures").insert({
      queue_id: queueId,
      platform,
      error_type: "processing_error",
      error_message: error.message,
      error_details: { error: error.toString() },
    });

    return { success: false, error: error.message };
  }
}
