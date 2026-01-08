import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { event_id, event_type } = await req.json();

    if (!event_id || !event_type) {
      throw new Error("event_id and event_type are required");
    }

    const results = {
      accumulators_processed: 0,
      legs_settled: 0,
      accumulators_won: 0,
      accumulators_lost: 0,
      errors: [] as string[],
    };

    let legs: any[] = [];

    if (event_type === 'soccer') {
      const { data: soccerFixture } = await supabase
        .from('soccer_fixtures')
        .select('id, status, home_score, away_score')
        .eq('id', event_id)
        .maybeSingle();

      if (!soccerFixture || soccerFixture.status !== 'finished') {
        throw new Error("Fixture is not finished");
      }

      const { data: legsData } = await supabase
        .from('accumulator_legs')
        .select('*, accumulator_bets(*)')
        .eq('fixture_id', event_id)
        .eq('status', 'pending');

      legs = legsData || [];

      for (const leg of legs) {
        try {
          let isWinner = false;
          const homeScore = soccerFixture.home_score || 0;
          const awayScore = soccerFixture.away_score || 0;
          const bothScored = homeScore > 0 && awayScore > 0;

          switch (leg.market_type) {
            case 'match_winner':
              if (leg.selection === 'home' && homeScore > awayScore) isWinner = true;
              else if (leg.selection === 'away' && awayScore > homeScore) isWinner = true;
              else if (leg.selection === 'draw' && homeScore === awayScore) isWinner = true;
              break;

            case 'over_under_2.5':
              if (leg.selection === 'over' && (homeScore + awayScore) > 2) isWinner = true;
              else if (leg.selection === 'under' && (homeScore + awayScore) <= 2) isWinner = true;
              break;

            case 'both_teams_score':
              if (leg.selection === 'yes' && bothScored) isWinner = true;
              else if (leg.selection === 'no' && !bothScored) isWinner = true;
              break;

            case 'btts_and_result':
              if (leg.selection === 'yes_home' && bothScored && homeScore > awayScore) isWinner = true;
              else if (leg.selection === 'yes_away' && bothScored && awayScore > homeScore) isWinner = true;
              else if (leg.selection === 'yes_draw' && bothScored && homeScore === awayScore) isWinner = true;
              else if (leg.selection === 'no_home' && !bothScored && homeScore > awayScore) isWinner = true;
              else if (leg.selection === 'no_away' && !bothScored && awayScore > homeScore) isWinner = true;
              else if (leg.selection === 'no_draw' && !bothScored && homeScore === awayScore) isWinner = true;
              break;
          }

          const { error: updateError } = await supabase
            .from('accumulator_legs')
            .update({
              status: isWinner ? 'won' : 'lost',
              settled_at: new Date().toISOString(),
            })
            .eq('id', leg.id);

          if (updateError) {
            results.errors.push(`Error updating leg ${leg.id}: ${updateError.message}`);
          } else {
            results.legs_settled++;
          }
        } catch (error: any) {
          results.errors.push(`Error processing leg ${leg.id}: ${error.message}`);
        }
      }
    } else if (event_type === 'racing') {
      const { data: race } = await supabase
        .from('races')
        .select('id, status, result_data')
        .eq('id', event_id)
        .maybeSingle();

      if (!race || race.status !== 'result') {
        throw new Error("Race is not finished");
      }

      const { data: legsData } = await supabase
        .from('accumulator_legs')
        .select('*, accumulator_bets(*)')
        .eq('race_id', event_id)
        .eq('status', 'pending');

      legs = legsData || [];

      for (const leg of legs) {
        try {
          let isWinner = false;
          const resultData = race.result_data || {};
          const winner = resultData.winner;

          if (winner && leg.selection === winner) {
            isWinner = true;
          }

          const { error: updateError } = await supabase
            .from('accumulator_legs')
            .update({
              status: isWinner ? 'won' : 'lost',
              settled_at: new Date().toISOString(),
            })
            .eq('id', leg.id);

          if (updateError) {
            results.errors.push(`Error updating leg ${leg.id}: ${updateError.message}`);
          } else {
            results.legs_settled++;
          }
        } catch (error: any) {
          results.errors.push(`Error processing leg ${leg.id}: ${error.message}`);
        }
      }
    }

    const uniqueAccumulatorIds = [...new Set(legs.map(leg => leg.accumulator_id))];
    results.accumulators_processed = uniqueAccumulatorIds.length;

    const { data: settledAccumulators } = await supabase
      .from('accumulator_bets')
      .select('id, status')
      .in('id', uniqueAccumulatorIds)
      .neq('status', 'pending');

    if (settledAccumulators) {
      results.accumulators_won = settledAccumulators.filter(a => a.status === 'won').length;
      results.accumulators_lost = settledAccumulators.filter(a => a.status === 'lost').length;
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
