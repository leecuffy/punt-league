import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const RACING_API_BASE = "https://api.theracingapi.com/v1";
const RACING_USERNAME = "lEbo8n0moZ42L108qMhoMy8x";
const RACING_PASSWORD = "Id3WPeuAdWRDqRCeTwz5jvCJ";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const url = new URL(req.url);
    let path = url.searchParams.get("path") || "/racecards/standard";

    const auth = btoa(`${RACING_USERNAME}:${RACING_PASSWORD}`);

    const apiUrl = new URL(`${RACING_API_BASE}${path}`);
    url.searchParams.forEach((value, key) => {
      if (key !== "path") {
        apiUrl.searchParams.set(key, value);
      }
    });

    if (!apiUrl.searchParams.has("region")) {
      apiUrl.searchParams.set("region", "gb");
    }
    if (!apiUrl.searchParams.has("day")) {
      apiUrl.searchParams.set("day", "today");
    }

    const response = await fetch(apiUrl.toString(), {
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Racing API error (${response.status}): ${errorText}`);
      return new Response(
        JSON.stringify({ error: `Racing API error (${response.status})`, details: errorText }),
        {
          status: response.status,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});