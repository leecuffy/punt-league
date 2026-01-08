import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BETSAPI_BASE = "https://api.betsapi.com/v1";
const DELAY_BETWEEN_REQUESTS = 250;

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

    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

    const { data: fixturesToCheck, error: fetchError } = await supabase
      .from('soccer_fixtures')
      .select('id, league_name, home_team_id, away_team_id, start_time, status, home_score, away_score')
      .or('status.in.(upcoming,live),and(status.eq.finished,home_score.is.null)')
      .lt('start_time', twoHoursAgo.toISOString())
      .gt('start_time', threeDaysAgo.toISOString())
      .order('start_time', { ascending: false })
      .limit(10);

    if (fetchError) {
      throw new Error(`Failed to fetch fixtures: ${fetchError.message}`);
    }

    if (!fixturesToCheck || fixturesToCheck.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No fixtures to check",
          fixturesChecked: 0,
          fixturesSettled: 0,
          timestamp: new Date().toISOString(),
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Checking ${fixturesToCheck.length} fixtures for results...`);

    const results = {
      fixturesChecked: fixturesToCheck.length,
      fixturesSettled: 0,
      fixturesNotFinished: 0,
      totalBetsSettled: 0,
      totalWinningBets: 0,
      totalLosingBets: 0,
      totalPayout: 0,
      errors: [] as string[],
      settledFixtures: [] as any[],
    };

    for (const fixture of fixturesToCheck) {
      try {
        const apiUrl = `${BETSAPI_BASE}/event/view?token=${betsApiToken}&event_id=${fixture.id}`;
        const response = await fetch(apiUrl);

        if (!response.ok) {
          results.errors.push(`API error for fixture ${fixture.id}: ${response.status}`);
          await delay(DELAY_BETWEEN_REQUESTS);
          continue;
        }

        const data = await response.json();

        if (!data.success || !data.results || data.results.length === 0) {
          results.errors.push(`No data for fixture ${fixture.id}`);
          await delay(DELAY_BETWEEN_REQUESTS);
          continue;
        }

        const eventData = data.results[0];

        if (eventData.time_status !== '3') {
          results.fixturesNotFinished++;

          if (eventData.time_status === '1' && fixture.status !== 'live') {
            await supabase
              .from('soccer_fixtures')
              .update({ status: 'live', last_updated: new Date().toISOString() })
              .eq('id', fixture.id);
          }

          await delay(DELAY_BETWEEN_REQUESTS);
          continue;
        }

        if (!eventData.ss) {
          results.errors.push(`No score available for fixture ${fixture.id}`);
          await delay(DELAY_BETWEEN_REQUESTS);
          continue;
        }

        const scores = eventData.ss.split('-').map((s: string) => parseInt(s.trim()));

        if (scores.length !== 2 || scores.some((s: number) => isNaN(s))) {
          results.errors.push(`Invalid scores for fixture ${fixture.id}: ${eventData.ss}`);
          await delay(DELAY_BETWEEN_REQUESTS);
          continue;
        }

        const [homeScore, awayScore] = scores;

        const { error: updateError } = await supabase
          .from('soccer_fixtures')
          .update({
            status: 'finished',
            home_score: homeScore,
            away_score: awayScore,
            last_updated: new Date().toISOString(),
          })
          .eq('id', fixture.id);

        if (updateError) {
          results.errors.push(`Update error for fixture ${fixture.id}: ${updateError.message}`);
          await delay(DELAY_BETWEEN_REQUESTS);
          continue;
        }

        console.log(`Fixture ${fixture.id} finished: ${homeScore}-${awayScore}`);

        const { data: bets } = await supabase
          .from('soccer_bets')
          .select('*')
          .eq('fixture_id', fixture.id)
          .eq('status', 'pending');

        if (bets && bets.length > 0) {
          for (const bet of bets) {
            let betStatus = 'lost';
            let returnTokens = 0;
            const bothScored = homeScore > 0 && awayScore > 0;
            const totalGoals = homeScore + awayScore;

            switch (bet.market_type) {
              case 'match_winner':
                if (bet.selection === 'home' && homeScore > awayScore) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                } else if (bet.selection === 'away' && awayScore > homeScore) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                } else if (bet.selection === 'draw' && homeScore === awayScore) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                }
                break;
              case 'over_under_2.5':
                if (bet.selection === 'over' && totalGoals > 2.5) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                } else if (bet.selection === 'under' && totalGoals < 2.5) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                }
                break;
              case 'both_teams_score':
                if (bet.selection === 'yes' && bothScored) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                } else if (bet.selection === 'no' && !bothScored) {
                  betStatus = 'won';
                  returnTokens = Math.round(bet.potential_return);
                }
                break;
            }

            await supabase
              .from('soccer_bets')
              .update({
                status: betStatus,
                settled_at: new Date().toISOString(),
                actual_return: returnTokens,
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
                    description: `Won soccer bet`,
                    metadata: { bet_id: bet.id, fixture_id: fixture.id },
                  });
              }

              results.totalWinningBets++;
              results.totalPayout += returnTokens;
            } else {
              results.totalLosingBets++;
            }

            results.totalBetsSettled++;
          }
        }

        const { data: accLegs } = await supabase
          .from('accumulator_legs')
          .select('id, selection, market_type')
          .eq('fixture_id', fixture.id)
          .eq('status', 'pending');

        if (accLegs && accLegs.length > 0) {
          const bothScored = homeScore > 0 && awayScore > 0;
          const totalGoals = homeScore + awayScore;

          for (const leg of accLegs) {
            let legStatus = 'lost';

            switch (leg.market_type) {
              case 'match_winner':
                if (leg.selection === 'home' && homeScore > awayScore) legStatus = 'won';
                else if (leg.selection === 'away' && awayScore > homeScore) legStatus = 'won';
                else if (leg.selection === 'draw' && homeScore === awayScore) legStatus = 'won';
                break;
              case 'over_under_2.5':
                if (leg.selection === 'over' && totalGoals > 2.5) legStatus = 'won';
                else if (leg.selection === 'under' && totalGoals < 2.5) legStatus = 'won';
                break;
              case 'both_teams_score':
                if (leg.selection === 'yes' && bothScored) legStatus = 'won';
                else if (leg.selection === 'no' && !bothScored) legStatus = 'won';
                break;
            }

            await supabase
              .from('accumulator_legs')
              .update({
                status: legStatus,
                settled_at: new Date().toISOString(),
              })
              .eq('id', leg.id);
          }

          console.log(`Settled ${accLegs.length} accumulator legs for fixture ${fixture.id}`);
        }

        results.fixturesSettled++;
        results.settledFixtures.push({
          fixtureId: fixture.id,
          league: fixture.league_name,
          score: `${homeScore}-${awayScore}`,
          betsSettled: (bets?.length || 0),
          accLegsSettled: (accLegs?.length || 0),
        });

        await delay(DELAY_BETWEEN_REQUESTS);

      } catch (error: any) {
        results.errors.push(`Error processing fixture ${fixture.id}: ${error.message}`);
        await delay(DELAY_BETWEEN_REQUESTS);
      }
    }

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

    let accumulatorsSettled = 0;
    if (pendingAccumulators && pendingAccumulators.length > 0) {
      for (const acca of pendingAccumulators) {
        const legs = acca.accumulator_legs || [];
        const allSettled = legs.every((l: any) => l.status !== 'pending');

        if (allSettled && legs.length > 0) {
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
        }
      }
    }

    console.log(`Auto-settlement complete: ${results.fixturesSettled} fixtures, ${results.totalBetsSettled} bets, ${accumulatorsSettled} accumulators`);

    return new Response(
      JSON.stringify({
        success: true,
        ...results,
        accumulatorsSettled,
        timestamp: new Date().toISOString(),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error('Auto-settle soccer error:', error);
    return new Response(
      JSON.stringify({
        error: error.message,
        timestamp: new Date().toISOString(),
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
