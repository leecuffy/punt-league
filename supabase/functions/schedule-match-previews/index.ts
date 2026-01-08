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
    const todayStart = new Date(now);
    todayStart.setHours(9, 0, 0, 0);

    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const { data: fixtures, error: fixturesError } = await supabase
      .from("soccer_fixtures")
      .select(`
        id,
        league_name,
        start_time,
        home_team_id,
        away_team_id,
        home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(name),
        away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(name)
      `)
      .eq("status", "upcoming")
      .gte("start_time", todayStart.toISOString())
      .lt("start_time", tomorrowStart.toISOString())
      .in("league_name", [
        "Premier League",
        "Championship",
        "League One",
        "League Two",
        "Scottish Premiership",
      ]);

    if (fixturesError) {
      throw new Error(`Failed to fetch fixtures: ${fixturesError.message}`);
    }

    if (!fixtures || fixtures.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No matches found for today",
          fixtures_processed: 0,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const results = [];

    for (const fixture of fixtures) {
      try {
        const { data: existingPreview } = await supabase
          .from("match_preview_data")
          .select("id, status")
          .eq("fixture_id", fixture.id)
          .maybeSingle();

        if (existingPreview && existingPreview.status === "posted") {
          results.push({
            fixture_id: fixture.id,
            match: `${fixture.home_team.name} vs ${fixture.away_team.name}`,
            action: "skipped",
            reason: "Already posted",
          });
          continue;
        }

        const composeUrl = `${supabaseUrl}/functions/v1/compose-match-preview`;
        const composeResponse = await fetch(composeUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            fixture_id: fixture.id,
            schedule_for_9am: true,
          }),
        });

        if (!composeResponse.ok) {
          const error = await composeResponse.json();
          throw new Error(error.error || "Failed to compose preview");
        }

        const composeResult = await composeResponse.json();

        results.push({
          fixture_id: fixture.id,
          match: `${fixture.home_team.name} vs ${fixture.away_team.name}`,
          action: "scheduled",
          scheduled_for: composeResult.scheduled_for,
          preview_id: composeResult.preview_id,
        });

        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Error processing fixture ${fixture.id}:`, error);
        results.push({
          fixture_id: fixture.id,
          match: `${fixture.home_team?.name} vs ${fixture.away_team?.name}`,
          action: "failed",
          error: error.message,
        });
      }
    }

    const successCount = results.filter((r) => r.action === "scheduled").length;
    const failedCount = results.filter((r) => r.action === "failed").length;
    const skippedCount = results.filter((r) => r.action === "skipped").length;

    return new Response(
      JSON.stringify({
        success: true,
        message: "Match previews scheduled successfully",
        fixtures_processed: fixtures.length,
        scheduled: successCount,
        failed: failedCount,
        skipped: skippedCount,
        results,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error scheduling match previews:", error);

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
