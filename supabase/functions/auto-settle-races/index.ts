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

interface RaceRunner {
  horse_id: string;
  horse: string;
  position: string;
  btn: string;
  sp: string;
}

interface RaceResult {
  race_id: string;
  runners: RaceRunner[];
}

interface ResultsResponse {
  results: RaceResult[];
}

function normalizeHorseName(name: string): string {
  return name.replace(/\s*\([A-Z]{2,3}\)\s*$/i, '').trim();
}

function getBestDecimalOdds(runner: any): number {
  if (runner.best_odds) {
    return parseFloat(runner.best_odds);
  }
  if (runner.odds_decimal) {
    return parseFloat(runner.odds_decimal);
  }
  if (runner.odds) {
    const parts = runner.odds.split('/');
    if (parts.length === 2) {
      const numerator = parseFloat(parts[0]);
      const denominator = parseFloat(parts[1]);
      if (denominator > 0) {
        return (numerator / denominator) + 1;
      }
    }
  }
  return 1.0;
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

    const today = new Date().toISOString().split('T')[0];
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    console.log(`Fetching results from ${fiveDaysAgo} to ${today}...`);

    const allResults: RaceResult[] = [];

    try {
      const todayUrl = `${RACING_API_BASE}/results/today`;
      const todayResponse = await fetch(todayUrl, {
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/json"
        },
      });

      if (todayResponse.ok) {
        const todayData: ResultsResponse = await todayResponse.json();
        if (todayData.results && todayData.results.length > 0) {
          allResults.push(...todayData.results);
          console.log(`Found ${todayData.results.length} results for today`);
        }
      }
    } catch (error) {
      console.error(`Error fetching today's results:`, error);
    }

    let skip = 0;
    const limit = 50;
    let hasMore = true;

    while (hasMore) {
      try {
        const historicalUrl = `${RACING_API_BASE}/results?start_date=${fiveDaysAgo}&end_date=${today}&skip=${skip}&limit=${limit}`;
        const historicalResponse = await fetch(historicalUrl, {
          headers: {
            "Authorization": `Basic ${auth}`,
            "Content-Type": "application/json"
          },
        });

        if (historicalResponse.ok) {
          const historicalData: ResultsResponse = await historicalResponse.json();
          if (historicalData.results && historicalData.results.length > 0) {
            allResults.push(...historicalData.results);
            console.log(`Found ${historicalData.results.length} historical results (skip=${skip})`);
            skip += limit;
            hasMore = historicalData.results.length === limit;
          } else {
            hasMore = false;
          }
        } else {
          hasMore = false;
        }
      } catch (error) {
        console.error(`Error fetching historical results:`, error);
        hasMore = false;
      }
    }

    if (allResults.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No results available yet",
          dateRange: { from: fiveDaysAgo, to: today },
          racesChecked: 0,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${allResults.length} finished races total`);

    let racesSettled = 0;
    let betsSettled = 0;
    const settlementDetails = [];

    for (const result of allResults) {
      try {
        const { data: races } = await supabase
          .from('races')
          .select(`
            id,
            race_name,
            status,
            result_data,
            race_meetings!inner(
              racing_venues!inner(name)
            )
          `)
          .eq('external_id', result.race_id)
          .maybeSingle();

        let race = races;

        if (!race) {
          const { data: racesByExternalId } = await supabase
            .from('races')
            .select(`
              id,
              race_name,
              status,
              result_data,
              race_meetings!inner(
                meeting_date,
                racing_venues!inner(name)
              )
            `)
            .gte('race_meetings.meeting_date', fiveDaysAgo)
            .lte('race_meetings.meeting_date', today)
            .limit(1)
            .maybeSingle();

          race = racesByExternalId;
        }

        if (!race || race.status === 'result') {
          continue;
        }

        if (!result.runners || result.runners.length === 0) {
          continue;
        }

        const winner = result.runners.find(r => r.position === "1");
        const placed = result.runners.filter(r => {
          const pos = parseInt(r.position);
          return !isNaN(pos) && pos <= 3;
        });

        if (!winner) {
          continue;
        }

        await supabase
          .from('races')
          .update({
            status: 'result',
            result_data: {
              winner: normalizeHorseName(winner.horse),
              placed: placed.map(r => normalizeHorseName(r.horse)),
              runners: result.runners,
              updated_at: new Date().toISOString(),
            },
          })
          .eq('id', race.id);

        for (const runner of result.runners) {
          const finishPos = parseInt(runner.position);
          const originalName = runner.horse;
          const normalizedName = normalizeHorseName(runner.horse);

          const updateData = {
            finish_position: isNaN(finishPos) ? null : finishPos,
            starting_price: runner.sp,
          };

          const { data: updated } = await supabase
            .from('race_runners')
            .update(updateData)
            .eq('race_id', race.id)
            .eq('horse_name', originalName)
            .select('id');

          if (!updated || updated.length === 0) {
            await supabase
              .from('race_runners')
              .update(updateData)
              .eq('race_id', race.id)
              .eq('horse_name', normalizedName);
          }
        }

        const { data: bets } = await supabase
          .from('race_bets')
          .select(`
            *,
            race_runners:runner_id(
              horse_name,
              odds,
              odds_decimal,
              best_odds,
              finish_position
            )
          `)
          .eq('race_id', race.id)
          .eq('status', 'pending')
          .not('runner_id', 'is', null);

        let raceBetsSettled = 0;

        if (bets && bets.length > 0) {
          for (const bet of bets) {
            const runner = bet.race_runners;
            let betStatus = 'lost';
            let returnTokens = 0;

            const decimalOdds = getBestDecimalOdds(runner);
            let finishPosition = runner.finish_position;

            if (!finishPosition && race.result_data) {
              const resultData = typeof race.result_data === 'string'
                ? JSON.parse(race.result_data)
                : race.result_data;

              const normalizedSelection = normalizeHorseName(bet.selection);
              const normalizedWinner = normalizeHorseName(resultData.winner || '');

              if (normalizedSelection === normalizedWinner) {
                finishPosition = 1;
              } else if (resultData.placed) {
                const normalizedPlaced = resultData.placed.map((p: string) => normalizeHorseName(p));
                const placedIndex = normalizedPlaced.indexOf(normalizedSelection);
                if (placedIndex >= 0) {
                  finishPosition = placedIndex + 1;
                }
              }
            }

            if (bet.bet_type === 'win' && finishPosition === 1) {
              betStatus = 'won';
              returnTokens = Math.round(bet.stake_tokens * decimalOdds);
            } else if (bet.bet_type === 'place' && finishPosition && finishPosition <= 3) {
              betStatus = 'won';
              const placeOdds = 1 + ((decimalOdds - 1) * 0.25);
              returnTokens = Math.round(bet.stake_tokens * placeOdds);
            } else if (bet.bet_type === 'each_way') {
              if (finishPosition === 1) {
                const winReturn = bet.stake_tokens * decimalOdds;
                const placeOdds = 1 + ((decimalOdds - 1) * 0.25);
                const placeReturn = bet.stake_tokens * placeOdds;
                betStatus = 'won';
                returnTokens = Math.round(winReturn + placeReturn);
              } else if (finishPosition && finishPosition <= 3) {
                const placeOdds = 1 + ((decimalOdds - 1) * 0.25);
                betStatus = 'won';
                returnTokens = Math.round(bet.stake_tokens * placeOdds);
              }
            }

            await supabase
              .from('race_bets')
              .update({
                status: betStatus,
                settled_at: new Date().toISOString(),
                return_tokens: returnTokens,
                final_odds_used: decimalOdds.toFixed(2),
              })
              .eq('id', bet.id);

            if (betStatus === 'won' && returnTokens > 0) {
              const { data: wallet } = await supabase
                .from('user_wallets')
                .select('token_balance, total_earned')
                .eq('user_id', bet.user_id)
                .single();

              if (wallet) {
                await supabase
                  .from('user_wallets')
                  .update({
                    token_balance: wallet.token_balance + returnTokens,
                    total_earned: wallet.total_earned + returnTokens,
                  })
                  .eq('user_id', bet.user_id);

                await supabase
                  .from('token_transactions')
                  .insert({
                    user_id: bet.user_id,
                    transaction_type: 'bet_won',
                    amount: returnTokens,
                    description: `Won bet on ${bet.selection} - ${race.race_name}`,
                    metadata: {
                      bet_id: bet.id,
                      race_id: race.id,
                      selection: bet.selection,
                      odds: decimalOdds,
                      stake: bet.stake_tokens,
                    },
                  });
              }
            }

            raceBetsSettled++;
            betsSettled++;
          }
        }

        const { data: accLegs } = await supabase
          .from('accumulator_legs')
          .select('id, selection, market_type, is_each_way')
          .eq('race_id', race.id)
          .eq('status', 'pending');

        let accLegsSettled = 0;
        if (accLegs && accLegs.length > 0) {
          const normalizedWinner = normalizeHorseName(winner.horse);
          const normalizedPlaced = placed.map(r => normalizeHorseName(r.horse));

          for (const leg of accLegs) {
            const normalizedSelection = normalizeHorseName(leg.selection);
            let legStatus = 'lost';

            if (leg.market_type === 'win' || !leg.is_each_way) {
              if (normalizedSelection === normalizedWinner) {
                legStatus = 'won';
              }
            } else if (leg.is_each_way) {
              if (normalizedPlaced.includes(normalizedSelection)) {
                legStatus = 'won';
              }
            }

            await supabase
              .from('accumulator_legs')
              .update({
                status: legStatus,
                settled_at: new Date().toISOString(),
              })
              .eq('id', leg.id);

            accLegsSettled++;
          }

          console.log(`Settled ${accLegsSettled} accumulator legs for race ${race.id}`);
        }

        racesSettled++;
        settlementDetails.push({
          raceId: race.id,
          raceName: race.race_name,
          winner: normalizeHorseName(winner.horse),
          betsSettled: raceBetsSettled,
          accLegsSettled,
        });

        console.log(`Settled ${race.race_name}: Winner ${normalizeHorseName(winner.horse)}, ${raceBetsSettled} bets, ${accLegsSettled} acca legs`);

      } catch (error) {
        console.error(`Error processing race ${result.race_id}:`, error);
      }
    }

    let accumulatorsSettled = 0;
    const { data: pendingAccumulators } = await supabase
      .from('accumulator_bets')
      .select(`
        id,
        user_id,
        total_stake,
        original_odds,
        potential_return,
        accumulator_legs(id, status, locked_odds, is_void)
      `)
      .eq('status', 'pending');

    if (pendingAccumulators && pendingAccumulators.length > 0) {
      for (const acca of pendingAccumulators) {
        const legs = acca.accumulator_legs || [];
        const allSettled = legs.every((l: any) => l.status !== 'pending');

        if (allSettled && legs.length > 0) {
          const hasLostLeg = legs.some((l: any) => l.status === 'lost' && !l.is_void);
          const allWonOrVoid = legs.every((l: any) => l.status === 'won' || l.is_void);

          let accaStatus = 'lost';
          let actualReturn = 0;

          if (allWonOrVoid) {
            accaStatus = 'won';
            const nonVoidLegs = legs.filter((l: any) => !l.is_void);
            const combinedOdds = nonVoidLegs.reduce((acc: number, l: any) => acc * (l.locked_odds || 1), 1);
            actualReturn = Math.round(acca.total_stake * combinedOdds);
          }

          await supabase
            .from('accumulator_bets')
            .update({
              status: accaStatus,
              actual_return: actualReturn,
              settled_at: new Date().toISOString(),
            })
            .eq('id', acca.id);

          if (accaStatus === 'won' && actualReturn > 0) {
            const { data: wallet } = await supabase
              .from('user_wallets')
              .select('token_balance, total_earned')
              .eq('user_id', acca.user_id)
              .single();

            if (wallet) {
              await supabase
                .from('user_wallets')
                .update({
                  token_balance: wallet.token_balance + actualReturn,
                  total_earned: wallet.total_earned + actualReturn,
                })
                .eq('user_id', acca.user_id);

              await supabase
                .from('token_transactions')
                .insert({
                  user_id: acca.user_id,
                  transaction_type: 'bet_won',
                  amount: actualReturn,
                  description: `Won accumulator bet`,
                  metadata: { bet_id: acca.id },
                });
            }
          }

          accumulatorsSettled++;
          console.log(`Settled accumulator ${acca.id}: ${accaStatus}, return ${actualReturn}`);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        dateRange: { from: fiveDaysAgo, to: today },
        racesChecked: allResults.length,
        racesSettled,
        betsSettled,
        accumulatorsSettled,
        details: settlementDetails,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error('Auto-settlement error:', error);
    return new Response(
      JSON.stringify({
        error: error.message,
        timestamp: new Date().toISOString(),
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});