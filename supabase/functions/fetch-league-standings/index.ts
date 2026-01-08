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

    const { data: credentials } = await supabase
      .from("api_credentials")
      .select("api_key")
      .eq("provider", "betsapi")
      .eq("is_active", true)
      .maybeSingle();

    if (!credentials?.api_key) {
      throw new Error("No active BetsAPI credentials found");
    }

    const betsApiKey = credentials.api_key;
    const currentSeason = "2024-2025";

    const leaguesToFetch = [
      { league_id: "1625", name: "Premier League" },
      { league_id: "1204", name: "Championship" },
      { league_id: "1205", name: "League One" },
      { league_id: "1206", name: "League Two" },
      { league_id: "1269", name: "Scottish Premiership" },
    ];

    const results = [];

    for (const league of leaguesToFetch) {
      try {
        const standingsUrl = `https://api.betsapi.com/v3/league/table?token=${betsApiKey}&league_id=${league.league_id}`;
        const response = await fetch(standingsUrl);

        if (!response.ok) {
          console.error(`Failed to fetch standings for ${league.name}`);
          continue;
        }

        const data = await response.json();

        if (!data.results || !data.results.total) {
          console.error(`No standings data for ${league.name}`);
          continue;
        }

        const standings = data.results.total;

        for (const teamData of standings) {
          const teamId = parseInt(teamData.team_id);

          await supabase
            .from("soccer_teams")
            .upsert({
              id: teamId,
              name: teamData.team_name,
              badge_url: teamData.team_logo || null,
            }, {
              onConflict: "id",
              ignoreDuplicates: false,
            });

          const formString = teamData.form ? teamData.form.substring(0, 5) : null;

          await supabase
            .from("league_standings")
            .upsert({
              team_id: teamId,
              league_name: league.name,
              season: currentSeason,
              position: parseInt(teamData.pos) || 0,
              played: parseInt(teamData.p) || 0,
              won: parseInt(teamData.w) || 0,
              drawn: parseInt(teamData.d) || 0,
              lost: parseInt(teamData.l) || 0,
              goals_for: parseInt(teamData.f) || 0,
              goals_against: parseInt(teamData.a) || 0,
              goal_difference: parseInt(teamData.gd) || 0,
              points: parseInt(teamData.pts) || 0,
              form_string: formString,
              last_updated: new Date().toISOString(),
            }, {
              onConflict: "team_id,league_name,season",
              ignoreDuplicates: false,
            });
        }

        results.push({
          league: league.name,
          teams_updated: standings.length,
          success: true,
        });

        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`Error processing ${league.name}:`, error);
        results.push({
          league: league.name,
          success: false,
          error: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "League standings updated successfully",
        results,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error fetching league standings:", error);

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
