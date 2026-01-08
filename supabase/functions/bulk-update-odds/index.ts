import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BETSAPI_BASE = "https://api.betsapi.com/v1";
const DELAY_BETWEEN_REQUESTS = 300;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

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
      throw new Error("BETSAPI_TOKEN environment variable is not set");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { sport, fixture_ids, race_ids } = await req.json();

    const results = {
      updated_odds: [] as any[],
      errors: [] as string[],
    };

    if (sport === 'soccer' && fixture_ids && Array.isArray(fixture_ids)) {
      for (const fixtureId of fixture_ids) {
        try {
          await delay(DELAY_BETWEEN_REQUESTS);

          const oddsUrl = `${BETSAPI_BASE}/event/odds?token=${betsApiToken}&event_id=${fixtureId}`;
          const oddsResponse = await fetch(oddsUrl);

          if (!oddsResponse.ok) {
            results.errors.push(`Failed to fetch odds for fixture ${fixtureId}`);
            continue;
          }

          const oddsData = await oddsResponse.json();

          if (!oddsData.success || !oddsData.results) {
            results.errors.push(`No odds data for fixture ${fixtureId}`);
            continue;
          }

          const mainOdds = oddsData.results.find((o: any) => o.bet_id === '1');

          if (mainOdds && mainOdds.odds) {
            for (const [key, value] of Object.entries(mainOdds.odds)) {
              if (typeof value === 'string' && parseFloat(value) > 0) {
                let selection = '';
                if (key === '1') selection = 'home';
                else if (key === 'X') selection = 'draw';
                else if (key === '2') selection = 'away';

                if (selection) {
                  const newOdds = parseFloat(value);

                  await supabase
                    .from('soccer_odds')
                    .upsert({
                      fixture_id: fixtureId,
                      market_type: 'match_winner',
                      selection: selection,
                      odds: newOdds,
                      last_updated: new Date().toISOString(),
                    }, {
                      onConflict: 'fixture_id,market_type,selection',
                      ignoreDuplicates: false,
                    });

                  results.updated_odds.push({
                    fixture_id: fixtureId,
                    market_type: 'match_winner',
                    selection,
                    odds: newOdds,
                  });
                }
              }
            }
          }

          const ouOdds = oddsData.results.find((o: any) => o.bet_id === '3' || o.name?.includes('Over/Under'));

          if (ouOdds && ouOdds.odds) {
            for (const [key, value] of Object.entries(ouOdds.odds)) {
              if (typeof value === 'string' && parseFloat(value) > 0) {
                let selection = '';
                if (key.toLowerCase().includes('over')) selection = 'over';
                else if (key.toLowerCase().includes('under')) selection = 'under';

                if (selection) {
                  const newOdds = parseFloat(value);

                  await supabase
                    .from('soccer_odds')
                    .upsert({
                      fixture_id: fixtureId,
                      market_type: 'over_under_2.5',
                      selection: selection,
                      odds: newOdds,
                      last_updated: new Date().toISOString(),
                    }, {
                      onConflict: 'fixture_id,market_type,selection',
                      ignoreDuplicates: false,
                    });

                  results.updated_odds.push({
                    fixture_id: fixtureId,
                    market_type: 'over_under_2.5',
                    selection,
                    odds: newOdds,
                  });
                }
              }
            }
          }

          const bttsOdds = oddsData.results.find((o: any) => o.name?.toLowerCase().includes('both teams'));

          if (bttsOdds && bttsOdds.odds) {
            for (const [key, value] of Object.entries(bttsOdds.odds)) {
              if (typeof value === 'string' && parseFloat(value) > 0) {
                let selection = '';
                if (key.toLowerCase().includes('yes')) selection = 'yes';
                else if (key.toLowerCase().includes('no')) selection = 'no';

                if (selection) {
                  const newOdds = parseFloat(value);

                  await supabase
                    .from('soccer_odds')
                    .upsert({
                      fixture_id: fixtureId,
                      market_type: 'both_teams_score',
                      selection: selection,
                      odds: newOdds,
                      last_updated: new Date().toISOString(),
                    }, {
                      onConflict: 'fixture_id,market_type,selection',
                      ignoreDuplicates: false,
                    });

                  results.updated_odds.push({
                    fixture_id: fixtureId,
                    market_type: 'both_teams_score',
                    selection,
                    odds: newOdds,
                  });
                }
              }
            }
          }

          const bttsResultOdds = oddsData.results.find((o: any) =>
            o.name?.toLowerCase().includes('both teams to score') &&
            o.name?.toLowerCase().includes('result')
          );

          if (bttsResultOdds && bttsResultOdds.odds) {
            const selectionMapping: { [key: string]: string } = {
              'yes_1': 'yes_home',
              'yes_x': 'yes_draw',
              'yes_2': 'yes_away',
              'no_1': 'no_home',
              'no_x': 'no_draw',
              'no_2': 'no_away',
            };

            for (const [key, value] of Object.entries(bttsResultOdds.odds)) {
              if (typeof value === 'string' && parseFloat(value) > 0) {
                const selection = selectionMapping[key.toLowerCase()];

                if (selection) {
                  const newOdds = parseFloat(value);

                  await supabase
                    .from('soccer_odds')
                    .upsert({
                      fixture_id: fixtureId,
                      market_type: 'btts_and_result',
                      selection: selection,
                      odds: newOdds,
                      last_updated: new Date().toISOString(),
                    }, {
                      onConflict: 'fixture_id,market_type,selection',
                      ignoreDuplicates: false,
                    });

                  results.updated_odds.push({
                    fixture_id: fixtureId,
                    market_type: 'btts_and_result',
                    selection,
                    odds: newOdds,
                  });
                }
              }
            }
          }
        } catch (error: any) {
          results.errors.push(`Error processing fixture ${fixtureId}: ${error.message}`);
        }
      }
    }

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
