import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Parse request body to check what type of content to generate
    let requestData: { type?: string } = {};
    try {
      requestData = await req.json();
    } catch {
      // Default to generating all types
      requestData = { type: "all" };
    }

    const contentType = requestData.type || "all";
    const results: any = {
      success: true,
      timestamp: new Date().toISOString(),
    };

    // Generate news insights
    if (contentType === "all" || contentType === "insights") {
      const { data: insightsResult, error: insightsError } = await supabase.rpc(
        "generate_app_news_insights"
      );

      if (insightsError) {
        console.error("Error generating insights:", insightsError);
        results.insights_error = insightsError.message;
      } else {
        results.insights = insightsResult;
      }
    }

    // Generate fallback articles
    if (contentType === "all" || contentType === "articles") {
      const { data: articlesResult, error: articlesError } = await supabase.rpc(
        "generate_fallback_news_articles"
      );

      if (articlesError) {
        console.error("Error generating articles:", articlesError);
        results.articles_error = articlesError.message;
      } else {
        results.articles = articlesResult;
      }
    }

    // Ensure minimum daily news
    if (contentType === "all" || contentType === "ensure_minimum") {
      const { data: minimumResult, error: minimumError } = await supabase.rpc(
        "ensure_minimum_daily_news"
      );

      if (minimumError) {
        console.error("Error ensuring minimum news:", minimumError);
        results.minimum_error = minimumError.message;
      } else {
        results.minimum_check = minimumResult;
      }
    }

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in generate-app-news:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});