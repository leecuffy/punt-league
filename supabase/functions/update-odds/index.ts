import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const RACING_API_BASE = "https://api.theracingapi.com/v1";
const RACING_USERNAME = "lEbo8n0moZ42L108qMhoMy8x";
const RACING_PASSWORD = "Id3WPeuAdWRDqRCeTwz5jvCJ";

const UK_FRACTIONAL_ODDS: Array<{ decimal: number; fraction: string }> = [
  { decimal: 1.08, fraction: "1/12" },
  { decimal: 1.10, fraction: "1/10" },
  { decimal: 1.14, fraction: "1/7" },
  { decimal: 1.17, fraction: "1/6" },
  { decimal: 1.20, fraction: "1/5" },
  { decimal: 1.25, fraction: "1/4" },
  { decimal: 1.29, fraction: "2/7" },
  { decimal: 1.33, fraction: "1/3" },
  { decimal: 1.36, fraction: "4/11" },
  { decimal: 1.40, fraction: "2/5" },
  { decimal: 1.44, fraction: "4/9" },
  { decimal: 1.50, fraction: "1/2" },
  { decimal: 1.53, fraction: "8/15" },
  { decimal: 1.57, fraction: "4/7" },
  { decimal: 1.62, fraction: "8/13" },
  { decimal: 1.67, fraction: "4/6" },
  { decimal: 1.73, fraction: "8/11" },
  { decimal: 1.80, fraction: "4/5" },
  { decimal: 1.83, fraction: "5/6" },
  { decimal: 1.91, fraction: "10/11" },
  { decimal: 2.00, fraction: "Evs" },
  { decimal: 2.10, fraction: "11/10" },
  { decimal: 2.20, fraction: "6/5" },
  { decimal: 2.25, fraction: "5/4" },
  { decimal: 2.38, fraction: "11/8" },
  { decimal: 2.50, fraction: "6/4" },
  { decimal: 2.63, fraction: "13/8" },
  { decimal: 2.75, fraction: "7/4" },
  { decimal: 2.88, fraction: "15/8" },
  { decimal: 3.00, fraction: "2/1" },
  { decimal: 3.25, fraction: "9/4" },
  { decimal: 3.50, fraction: "5/2" },
  { decimal: 3.75, fraction: "11/4" },
  { decimal: 4.00, fraction: "3/1" },
  { decimal: 4.33, fraction: "10/3" },
  { decimal: 4.50, fraction: "7/2" },
  { decimal: 5.00, fraction: "4/1" },
  { decimal: 5.50, fraction: "9/2" },
  { decimal: 6.00, fraction: "5/1" },
  { decimal: 6.50, fraction: "11/2" },
  { decimal: 7.00, fraction: "6/1" },
  { decimal: 7.50, fraction: "13/2" },
  { decimal: 8.00, fraction: "7/1" },
  { decimal: 8.50, fraction: "15/2" },
  { decimal: 9.00, fraction: "8/1" },
  { decimal: 9.50, fraction: "17/2" },
  { decimal: 10.00, fraction: "9/1" },
  { decimal: 11.00, fraction: "10/1" },
  { decimal: 12.00, fraction: "11/1" },
  { decimal: 13.00, fraction: "12/1" },
  { decimal: 14.00, fraction: "13/1" },
  { decimal: 15.00, fraction: "14/1" },
  { decimal: 17.00, fraction: "16/1" },
  { decimal: 19.00, fraction: "18/1" },
  { decimal: 21.00, fraction: "20/1" },
  { decimal: 26.00, fraction: "25/1" },
  { decimal: 34.00, fraction: "33/1" },
  { decimal: 41.00, fraction: "40/1" },
  { decimal: 51.00, fraction: "50/1" },
  { decimal: 67.00, fraction: "66/1" },
  { decimal: 101.00, fraction: "100/1" },
  { decimal: 151.00, fraction: "150/1" },
  { decimal: 201.00, fraction: "200/1" },
];

function decimalToUKFractional(decimal: number): string {
  if (decimal <= 1.01) return "1/100";
  if (decimal >= 201) {
    const numerator = Math.round(decimal - 1);
    return `${numerator}/1`;
  }

  let closest = UK_FRACTIONAL_ODDS[0];
  let minDiff = Math.abs(decimal - closest.decimal);

  for (const odds of UK_FRACTIONAL_ODDS) {
    const diff = Math.abs(decimal - odds.decimal);
    if (diff < minDiff) {
      minDiff = diff;
      closest = odds;
    }
  }

  return closest.fraction;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const auth = btoa(`${RACING_USERNAME}:${RACING_PASSWORD}`);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const url = new URL(req.url);
    const raceId = url.searchParams.get("raceId");

    if (raceId) {
      const { data: race } = await supabase
        .from('races')
        .select('id')
        .eq('id', raceId)
        .maybeSingle();

      if (!race) {
        return new Response(
          JSON.stringify({ error: "Race not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: runners } = await supabase
        .from('race_runners')
        .select('id, horse_id')
        .eq('race_id', raceId);

      if (!runners || runners.length === 0) {
        return new Response(
          JSON.stringify({ updated: 0, message: "No runners found" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let updated = 0;
      for (const runner of runners) {
        if (runner.horse_id) {
          const oddsUrl = `${RACING_API_BASE}/horses/${runner.horse_id}/odds`;
          const response = await fetch(oddsUrl, {
            headers: { "Authorization": `Basic ${auth}`, "Content-Type": "application/json" },
          });

          if (response.ok) {
            const oddsData = await response.json();
            if (oddsData.odds) {
              const oddsDecimal = parseFloat(oddsData.odds) || 1.0;
              const fractionalOdds = decimalToUKFractional(oddsDecimal);
              await supabase
                .from('race_runners')
                .update({
                  odds: fractionalOdds,
                  odds_decimal: oddsDecimal,
                  is_favorite: oddsData.is_favorite || false,
                })
                .eq('id', runner.id);
              updated++;
            }
          }
        }
      }

      return new Response(
        JSON.stringify({ updated, total: runners.length }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const date = url.searchParams.get("date") || new Date().toISOString().split('T')[0];
    const { data: meetings } = await supabase
      .from('race_meetings')
      .select(`
        id,
        races (
          id
        )
      `)
      .eq('meeting_date', date)
      .limit(5);

    if (!meetings || meetings.length === 0) {
      return new Response(
        JSON.stringify({ updated: 0, message: "No meetings found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let totalUpdated = 0;
    let totalRunners = 0;

    for (const meeting of meetings) {
      if (meeting.races && Array.isArray(meeting.races)) {
        for (const race of meeting.races) {
          const { data: runners } = await supabase
            .from('race_runners')
            .select('id, horse_id')
            .eq('race_id', race.id);

          if (runners) {
            totalRunners += runners.length;
            for (const runner of runners) {
              if (runner.horse_id) {
                try {
                  const oddsUrl = `${RACING_API_BASE}/horses/${runner.horse_id}/odds`;
                  const response = await fetch(oddsUrl, {
                    headers: { "Authorization": `Basic ${auth}`, "Content-Type": "application/json" },
                  });

                  if (response.ok) {
                    const oddsData = await response.json();
                    if (oddsData.odds) {
                      const oddsDecimal = parseFloat(oddsData.odds) || 1.0;
                      const fractionalOdds = decimalToUKFractional(oddsDecimal);
                      await supabase
                        .from('race_runners')
                        .update({
                          odds: fractionalOdds,
                          odds_decimal: oddsDecimal,
                          is_favorite: oddsData.is_favorite || false,
                        })
                        .eq('id', runner.id);
                      totalUpdated++;
                    }
                  }
                } catch (error) {
                  console.error(`Error updating odds for runner ${runner.id}:`, error);
                }
              }
            }
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ updated: totalUpdated, total: totalRunners }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});