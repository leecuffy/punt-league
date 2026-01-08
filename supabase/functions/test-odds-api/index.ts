import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const betsApiToken = Deno.env.get("BETSAPI_TOKEN");

    if (!betsApiToken) {
      throw new Error("BETSAPI_TOKEN not set");
    }

    const url = new URL(req.url);
    const fixtureId = url.searchParams.get("fixture_id") || "10347166";

    const oddsUrl = `https://api.betsapi.com/v1/event/odds?token=${betsApiToken}&event_id=${fixtureId}`;
    console.log(`Fetching odds from: ${oddsUrl}`);

    const response = await fetch(oddsUrl);
    const data = await response.json();

    return new Response(JSON.stringify(data, null, 2), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});