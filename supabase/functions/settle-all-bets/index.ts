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

    const results = {
      racing: { success: false, message: "", details: null as any },
      soccer: { success: false, message: "", details: null as any },
      accumulator: { success: false, message: "", details: null as any },
      queue: { success: false, message: "", details: null as any },
      reprocess: { success: false, message: "", details: null as any },
      timestamp: new Date().toISOString(),
    };

    // 1. Settle Racing Bets
    try {
      const racingUrl = `${supabaseUrl}/functions/v1/auto-settle-races`;
      const racingResponse = await fetch(racingUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
        },
      });

      if (racingResponse.ok) {
        const racingData = await racingResponse.json();
        results.racing.success = true;
        results.racing.details = racingData;
        results.racing.message = `Settled ${racingData.betsSettled || 0} racing bets from ${racingData.racesSettled || 0} races`;
      } else {
        const errorText = await racingResponse.text();
        results.racing.message = `Racing settlement failed: ${errorText}`;
      }
    } catch (error: any) {
      results.racing.message = `Racing settlement error: ${error.message}`;
    }

    // 2. Settle Soccer Bets
    try {
      const soccerUrl = `${supabaseUrl}/functions/v1/auto-settle-soccer`;
      const soccerResponse = await fetch(soccerUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
        },
      });

      if (soccerResponse.ok) {
        const soccerData = await soccerResponse.json();
        results.soccer.success = true;
        results.soccer.details = soccerData;
        results.soccer.message = `Checked ${soccerData.fixturesChecked || 0} fixtures, settled ${soccerData.fixturesSettled || 0} fixtures with ${soccerData.totalBetsSettled || 0} bets`;
      } else {
        const errorText = await soccerResponse.text();
        results.soccer.message = `Soccer settlement failed: ${errorText}`;
      }
    } catch (error: any) {
      results.soccer.message = `Soccer settlement error: ${error.message}`;
    }

    // 3. Settle Accumulator Bets via database function
    try {
      const { data: accData, error: accError } = await supabase.rpc('settle_all_ready_accumulators');
      if (accError) throw accError;
      results.accumulator.success = true;
      results.accumulator.details = accData;
      results.accumulator.message = `Processed ${accData?.accumulators_processed || 0} accumulators (${accData?.accumulators_won || 0} won, ${accData?.accumulators_lost || 0} lost)`;
    } catch (error: any) {
      results.accumulator.message = `Accumulator settlement error: ${error.message}`;
    }

    // 4. Process settlement queue (retry failed items)
    try {
      const { data: queueData, error: queueError } = await supabase.rpc('process_settlement_queue');
      if (queueError) throw queueError;
      results.queue.success = true;
      results.queue.details = queueData;
      results.queue.message = `Queue: ${queueData?.processed || 0} processed (${queueData?.succeeded || 0} succeeded, ${queueData?.failed || 0} failed)`;
    } catch (error: any) {
      results.queue.message = `Queue processing error: ${error.message}`;
    }

    // 5. Reprocess any stuck bets from finished events
    try {
      const { data: fixtureData, error: fixtureError } = await supabase.rpc('reprocess_finished_fixtures');
      const { data: raceData, error: raceError } = await supabase.rpc('reprocess_finished_races');

      const fixturesSettled = fixtureData?.total_bets_settled || 0;
      const racesSettled = raceData?.total_bets_settled || 0;

      results.reprocess.success = !fixtureError && !raceError;
      results.reprocess.details = { fixtures: fixtureData, races: raceData };
      results.reprocess.message = `Reprocessed: ${fixturesSettled} soccer bets, ${racesSettled} race bets`;
    } catch (error: any) {
      results.reprocess.message = `Reprocess error: ${error.message}`;
    }

    const overallSuccess = results.racing.success || results.soccer.success ||
                          results.accumulator.success || results.queue.success ||
                          results.reprocess.success;

    return new Response(
      JSON.stringify({
        success: overallSuccess,
        results,
        summary: {
          racingBets: results.racing.details?.betsSettled || 0,
          soccerBets: results.soccer.details?.totalBetsSettled || 0,
          accumulatorBets: results.accumulator.details?.accumulators_processed || 0,
          queueProcessed: results.queue.details?.processed || 0,
          reprocessedBets: (results.reprocess.details?.fixtures?.total_bets_settled || 0) +
                          (results.reprocess.details?.races?.total_bets_settled || 0),
          totalBetsSettled: (results.racing.details?.betsSettled || 0) +
                          (results.soccer.details?.totalBetsSettled || 0) +
                          (results.accumulator.details?.accumulators_processed || 0) +
                          (results.reprocess.details?.fixtures?.total_bets_settled || 0) +
                          (results.reprocess.details?.races?.total_bets_settled || 0),
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error('Settlement error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});