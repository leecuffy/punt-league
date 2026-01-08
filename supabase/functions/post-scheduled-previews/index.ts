import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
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

    const now = new Date();
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);

    const { data: previews, error: previewsError } = await supabase
      .from("match_preview_data")
      .select("*")
      .eq("status", "scheduled")
      .lte("scheduled_post_time", now.toISOString())
      .gte("scheduled_post_time", fiveMinutesAgo.toISOString());

    if (previewsError) {
      throw new Error(`Failed to fetch scheduled previews: ${previewsError.message}`);
    }

    if (!previews || previews.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No previews scheduled for posting at this time",
          posted: 0,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const results = [];

    for (const preview of previews) {
      try {
        const postUrl = `${supabaseUrl}/functions/v1/post-to-facebook`;
        const postResponse = await fetch(postUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            fixture_id: preview.fixture_id,
          }),
        });

        if (!postResponse.ok) {
          const error = await postResponse.json();
          throw new Error(error.error || "Failed to post to Facebook");
        }

        const postResult = await postResponse.json();

        await supabase
          .from("match_preview_data")
          .update({
            status: "posted",
            posted_at: new Date().toISOString(),
            facebook_post_id: postResult.facebook_post_id,
          })
          .eq("id", preview.id);

        results.push({
          preview_id: preview.id,
          fixture_id: preview.fixture_id,
          action: "posted",
          facebook_post_id: postResult.facebook_post_id,
        });

        await new Promise((resolve) => setTimeout(resolve, 2000));
      } catch (error) {
        console.error(`Error posting preview ${preview.id}:`, error);

        await supabase
          .from("match_preview_data")
          .update({
            status: "failed",
          })
          .eq("id", preview.id);

        results.push({
          preview_id: preview.id,
          fixture_id: preview.fixture_id,
          action: "failed",
          error: error.message,
        });
      }
    }

    const successCount = results.filter((r) => r.action === "posted").length;
    const failedCount = results.filter((r) => r.action === "failed").length;

    return new Response(
      JSON.stringify({
        success: true,
        message: "Scheduled previews processed",
        total: previews.length,
        posted: successCount,
        failed: failedCount,
        results,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error posting scheduled previews:", error);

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
