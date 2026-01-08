import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BETSAPI_BASE = "https://api.betsapi.com/v1";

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

    const url = new URL(req.url);
    const fixtureId = url.searchParams.get("fixture_id");

    let fixturesToSettle = [];

    if (fixtureId) {
      // Settle specific fixture
      const { data, error } = await supabase
        .from('soccer_fixtures')
        .select('*')
        .eq('id', fixtureId)
        .maybeSingle();

      if (error) throw error;
      if (data) fixturesToSettle.push(data);
    } else {
      // Settle all finished fixtures that haven't been settled yet
      const { data, error } = await supabase
        .from('soccer_fixtures')
        .select('*')
        .eq('status', 'live')
        .lt('start_time', new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()); // Started more than 2 hours ago

      if (error) throw error;
      fixturesToSettle = data || [];
    }

    const results = {
      fixturesChecked: fixturesToSettle.length,
      fixturesSettled: 0,
      totalBetsSettled: 0,
      totalWinningBets: 0,
      totalLosingBets: 0,
      totalPayout: 0,
      errors: [] as string[],
    };

    for (const fixture of fixturesToSettle) {
      try {
        // Fetch result from BetsAPI
        const apiUrl = `${BETSAPI_BASE}/event/view?token=${betsApiToken}&event_id=${fixture.id}`;
        const response = await fetch(apiUrl);

        if (!response.ok) {
          results.errors.push(`Failed to fetch result for fixture ${fixture.id}`);
          continue;
        }

        const data = await response.json();

        if (!data.success || !data.results || data.results.length === 0) {
          results.errors.push(`No result data for fixture ${fixture.id}`);
          continue;
        }

        const eventData = data.results[0];

        // Check if match has finished
        if (!eventData.ss || eventData.time_status !== '3') {
          // Not finished yet
          continue;
        }

        // Parse scores
        const scores = eventData.ss.split('-').map((s: string) => parseInt(s.trim()));
        
        if (scores.length !== 2 || scores.some((s: number) => isNaN(s))) {
          results.errors.push(`Invalid scores for fixture ${fixture.id}: ${eventData.ss}`);
          continue;
        }

        const [homeScore, awayScore] = scores;

        // Update fixture with result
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
          results.errors.push(`Failed to update fixture ${fixture.id}: ${updateError.message}`);
          continue;
        }

        // Settle bets using the database function
        const { data: settlementData, error: settlementError } = await supabase
          .rpc('settle_soccer_bets', { p_fixture_id: fixture.id });

        if (settlementError) {
          results.errors.push(`Settlement error for fixture ${fixture.id}: ${settlementError.message}`);
          continue;
        }

        if (settlementData && settlementData.length > 0) {
          const settlement = settlementData[0];
          results.fixturesSettled++;
          results.totalBetsSettled += settlement.settled_count || 0;
          results.totalWinningBets += settlement.winning_bets || 0;
          results.totalLosingBets += settlement.losing_bets || 0;
          results.totalPayout += settlement.total_payout || 0;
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
              event_id: fixture.id,
              event_type: 'soccer',
            }),
          });

          if (!accResponse.ok) {
            results.errors.push(`Accumulator settlement failed for fixture ${fixture.id}`);
          }
        } catch (accError: any) {
          results.errors.push(`Accumulator settlement error: ${accError.message}`);
        }
      } catch (error: any) {
        results.errors.push(`Error settling fixture ${fixture.id}: ${error.message}`);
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