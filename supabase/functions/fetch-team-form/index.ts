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

    const { data: teams } = await supabase
      .from("soccer_teams")
      .select("id, name");

    if (!teams || teams.length === 0) {
      throw new Error("No teams found in database");
    }

    const results = [];

    for (const team of teams) {
      try {
        const { data: homeMatches } = await supabase
          .from("soccer_fixtures")
          .select("*")
          .eq("home_team_id", team.id)
          .eq("status", "finished")
          .order("start_time", { ascending: false })
          .limit(10);

        const { data: awayMatches } = await supabase
          .from("soccer_fixtures")
          .select("*")
          .eq("away_team_id", team.id)
          .eq("status", "finished")
          .order("start_time", { ascending: false })
          .limit(10);

        const allMatches = [...(homeMatches || []), ...(awayMatches || [])]
          .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime())
          .slice(0, 10);

        if (allMatches.length === 0) {
          continue;
        }

        let last5Results = "";
        let last10Results = "";
        let homeFormLast5 = "";
        let awayFormLast5 = "";
        let goalsScored5 = 0;
        let goalsConceded5 = 0;
        let goalsScored10 = 0;
        let goalsConceded10 = 0;

        let currentStreakType = null;
        let currentStreakCount = 0;
        let lastResult = null;

        allMatches.forEach((match, index) => {
          const isHome = match.home_team_id === team.id;
          const goalsFor = isHome ? match.home_score : match.away_score;
          const goalsAgainst = isHome ? match.away_score : match.home_score;

          let result;
          if (goalsFor > goalsAgainst) result = "W";
          else if (goalsFor < goalsAgainst) result = "L";
          else result = "D";

          if (index < 5) {
            last5Results += result;
            goalsScored5 += goalsFor || 0;
            goalsConceded5 += goalsAgainst || 0;

            if (isHome) {
              homeFormLast5 += result;
            } else {
              awayFormLast5 += result;
            }
          }

          if (index < 10) {
            last10Results += result;
            goalsScored10 += goalsFor || 0;
            goalsConceded10 += goalsAgainst || 0;
          }

          if (lastResult === null) {
            lastResult = result;
            currentStreakType = result === "W" ? "win" : result === "L" ? "loss" : "draw";
            currentStreakCount = 1;
          } else if (result === lastResult) {
            currentStreakCount++;
          }
        });

        await supabase
          .from("team_form_detailed")
          .upsert({
            team_id: team.id,
            last_5_results: last5Results,
            last_10_results: last10Results,
            current_streak_type: currentStreakType,
            current_streak_count: currentStreakCount,
            goals_scored_last_5: goalsScored5,
            goals_conceded_last_5: goalsConceded5,
            goals_scored_last_10: goalsScored10,
            goals_conceded_last_10: goalsConceded10,
            home_form_last_5: homeFormLast5 || null,
            away_form_last_5: awayFormLast5 || null,
            last_updated: new Date().toISOString(),
          }, {
            onConflict: "team_id",
            ignoreDuplicates: false,
          });

        results.push({
          team_id: team.id,
          team_name: team.name,
          matches_analyzed: allMatches.length,
          form: last5Results,
          success: true,
        });
      } catch (error) {
        console.error(`Error processing team ${team.name}:`, error);
        results.push({
          team_id: team.id,
          team_name: team.name,
          success: false,
          error: error.message,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Team form updated successfully",
        teams_processed: results.filter((r) => r.success).length,
        teams_failed: results.filter((r) => !r.success).length,
        results: results.slice(0, 20),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error fetching team form:", error);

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
