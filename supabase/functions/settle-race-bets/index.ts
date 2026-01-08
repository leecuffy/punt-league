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

    if (!raceId) {
      return new Response(
        JSON.stringify({ error: "raceId parameter is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: race } = await supabase
      .from('races')
      .select('id, race_name, status, external_id, meeting:race_meetings(meeting_date, venue:racing_venues(name))')
      .eq('id', raceId)
      .single();

    if (!race) {
      return new Response(
        JSON.stringify({ error: "Race not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let winner: string | null = null;
    let placed: string[] = [];
    let raceResultData: RaceRunner[] = [];

    const todayUrl = `${RACING_API_BASE}/results/today`;
    const todayResponse = await fetch(todayUrl, {
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json"
      },
    });

    let matchedResult: RaceResult | null = null;

    if (todayResponse.ok) {
      const todayData = await todayResponse.json();
      if (todayData.results && race.external_id) {
        matchedResult = todayData.results.find((r: RaceResult) => r.race_id === race.external_id);
      }
    }

    if (!matchedResult) {
      const today = new Date().toISOString().split('T')[0];
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const historicalUrl = `${RACING_API_BASE}/results?start_date=${threeDaysAgo}&end_date=${today}&limit=50`;
      const historicalResponse = await fetch(historicalUrl, {
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/json"
        },
      });

      if (historicalResponse.ok) {
        const historicalData = await historicalResponse.json();
        if (historicalData.results && race.external_id) {
          matchedResult = historicalData.results.find((r: RaceResult) => r.race_id === race.external_id);
        }
      }
    }

    if (matchedResult && matchedResult.runners && matchedResult.runners.length > 0) {
      raceResultData = matchedResult.runners;
      const winnerRunner = matchedResult.runners.find(r => r.position === "1");
      if (winnerRunner) {
        winner = winnerRunner.horse;
      }
      placed = matchedResult.runners
        .filter(r => {
          const pos = parseInt(r.position);
          return !isNaN(pos) && pos <= 3;
        })
        .map(r => r.horse);
    }

    if (!winner) {
      return new Response(
        JSON.stringify({
          message: "Race results not yet available",
          raceId,
          status: race.status
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await supabase
      .from('races')
      .update({
        status: 'result',
        result_data: {
          winner,
          placed,
          runners: raceResultData,
          updated_at: new Date().toISOString(),
        },
      })
      .eq('id', raceId);

    for (const runner of raceResultData) {
      const finishPos = parseInt(runner.position);
      await supabase
        .from('race_runners')
        .update({
          finish_position: isNaN(finishPos) ? null : finishPos,
          starting_price: runner.sp,
        })
        .eq('race_id', raceId)
        .eq('horse_name', runner.horse);
    }

    const { data: bets } = await supabase
      .from('race_bets')
      .select('*')
      .eq('race_id', raceId)
      .eq('status', 'pending');

    let settledCount = 0;
    const results = [];

    if (bets && bets.length > 0) {
      for (const bet of bets) {
        let betStatus = 'lost';
        let returnTokens = 0;

        if (bet.bet_type === 'win' && bet.selection === winner) {
          betStatus = 'won';
          returnTokens = Math.round(parseFloat(bet.potential_return));
        } else if (bet.bet_type === 'place' && placed.includes(bet.selection)) {
          betStatus = 'won';
          returnTokens = Math.round(parseFloat(bet.potential_return));
        } else if (bet.bet_type === 'each_way') {
          if (bet.selection === winner) {
            betStatus = 'won';
            returnTokens = Math.round(parseFloat(bet.potential_return));
          } else if (placed.includes(bet.selection)) {
            betStatus = 'won';
            returnTokens = Math.round(parseFloat(bet.potential_return) * 0.25);
          }
        }

        await supabase
          .from('race_bets')
          .update({
            status: betStatus,
            settled_at: new Date().toISOString(),
            return_tokens: returnTokens,
          })
          .eq('id', bet.id);

        if (betStatus === 'won' && returnTokens > 0) {
          const { data: wallet } = await supabase
            .from('user_wallets')
            .select('token_balance')
            .eq('user_id', bet.user_id)
            .single();

          if (wallet) {
            await supabase
              .from('user_wallets')
              .update({
                token_balance: wallet.token_balance + returnTokens,
                total_earned: supabase.rpc('increment', { x: returnTokens }),
              })
              .eq('user_id', bet.user_id);

            await supabase
              .from('token_transactions')
              .insert({
                user_id: bet.user_id,
                transaction_type: 'bet_won',
                amount: returnTokens,
                description: `Won bet on ${bet.selection}`,
                metadata: {
                  bet_id: bet.id,
                  race_id: raceId,
                  selection: bet.selection,
                },
              });
          }
        }

        settledCount++;
        results.push({
          betId: bet.id,
          selection: bet.selection,
          status: betStatus,
          returnTokens,
        });
      }
    }

    try {
      const accumulatorSettleUrl = `${supabaseUrl}/functions/v1/settle-accumulator-bets`;
      const accResponse = await fetch(accumulatorSettleUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({
          event_id: raceId,
          event_type: 'racing',
        }),
      });

      if (!accResponse.ok) {
        console.error(`Accumulator settlement failed for race ${raceId}`);
      }
    } catch (accError) {
      console.error(`Accumulator settlement error:`, accError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        raceId,
        winner,
        placed,
        betsSettled: settledCount,
        results,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Error settling bets:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});