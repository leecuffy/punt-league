import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BETSAPI_BASE = "https://api.betsapi.com/v1";
const DELAY_BETWEEN_REQUESTS = 350;
const PROVIDER = "betsapi";
const MAX_EXECUTION_TIME = 50000;
const MAX_QUEUE_ITEMS_PER_RUN = 100;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  let syncStatId: string | null = null;

  try {
    const betsApiToken = Deno.env.get("BETSAPI_TOKEN");

    if (!betsApiToken) {
      throw new Error("BETSAPI_TOKEN environment variable is not set");
    }

    const startTime = Date.now();
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Create sync stats entry
    const { data: syncStat, error: syncStatError } = await supabase
      .from('soccer_sync_stats')
      .insert({
        sync_type: 'odds',
        status: 'running',
        started_at: new Date().toISOString()
      })
      .select()
      .single();

    if (!syncStatError && syncStat) {
      syncStatId = syncStat.id;
    }

    console.log('Starting odds queue processor');

    // Check API availability
    const { data: availabilityCheck } = await supabase.rpc('check_api_calls_available', {
      p_provider: PROVIDER,
      p_calls_needed: 10
    });

    if (!availabilityCheck || !availabilityCheck.available) {
      if (syncStatId) {
        await supabase
          .from('soccer_sync_stats')
          .update({
            status: 'failed',
            completed_at: new Date().toISOString(),
            error_message: 'Insufficient API calls available'
          })
          .eq('id', syncStatId);
      }
      return new Response(
        JSON.stringify({
          error: "Insufficient API calls available",
          calls_remaining: availabilityCheck?.calls_remaining || 0
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const availableCalls = availabilityCheck.calls_remaining;
    const maxItems = Math.min(MAX_QUEUE_ITEMS_PER_RUN, availableCalls - 50); // Keep 50 call buffer

    console.log(`Available API calls: ${availableCalls}, will process up to ${maxItems} items`);

    // Get pending queue items (including items ready for retry)
    // CRITICAL: Order by priority ASCENDING (lower numbers = higher priority)
    // Premier League = 1, Championship = 2, etc.
    const { data: queueItems, error: queueError } = await supabase
      .from('soccer_sync_queue')
      .select('*')
      .or(`status.eq.pending,and(status.eq.failed,next_retry_at.lte.${new Date().toISOString()})`)
      .order('priority', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(maxItems);

    if (queueError) {
      throw new Error(`Failed to fetch queue items: ${queueError.message}`);
    }

    if (!queueItems || queueItems.length === 0) {
      console.log('No items in queue to process');
      
      if (syncStatId) {
        await supabase
          .from('soccer_sync_stats')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            total_processed: 0,
            api_calls_made: 0
          })
          .eq('id', syncStatId);
      }

      return new Response(JSON.stringify({ message: 'Queue is empty', processed: 0 }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Processing ${queueItems.length} queue items`);

    const results = {
      processed: 0,
      successful: 0,
      failed: 0,
      errors: [] as string[],
      apiCallsMade: 0
    };

    for (const queueItem of queueItems) {
      const elapsed = Date.now() - startTime;
      if (elapsed > MAX_EXECUTION_TIME) {
        console.log(`Approaching timeout at ${elapsed}ms, stopping`);
        results.errors.push(`Stopped early to avoid timeout after ${results.processed} items`);
        break;
      }

      try {
        // Mark as processing
        await supabase.rpc('update_queue_status', {
          p_queue_id: queueItem.id,
          p_status: 'processing'
        });

        // Fetch odds from BetsAPI
        const oddsUrl = `${BETSAPI_BASE}/event/odds?token=${betsApiToken}&event_id=${queueItem.fixture_id}`;
        const oddsResponse = await fetch(oddsUrl);
        results.apiCallsMade++;

        if (!oddsResponse.ok) {
          throw new Error(`BetsAPI returned ${oddsResponse.status}`);
        }

        const oddsData = await oddsResponse.json();

        if (!oddsData.success || !oddsData.results) {
          throw new Error('No odds data in response');
        }

        let oddsStored = 0;

        // Store Match Winner odds (market type 1)
        for (const [key, oddsList] of Object.entries(oddsData.results)) {
          if (key.endsWith('_1') && Array.isArray(oddsList) && oddsList.length > 0) {
            const odds = oddsList[0] as any;
            
            if (odds.home_od) {
              await supabase.from('soccer_odds').upsert({
                fixture_id: queueItem.fixture_id,
                market_type: 'match_winner',
                selection: 'home',
                odds: parseFloat(odds.home_od),
                last_updated: new Date().toISOString(),
              }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
              oddsStored++;
            }
            
            if (odds.draw_od) {
              await supabase.from('soccer_odds').upsert({
                fixture_id: queueItem.fixture_id,
                market_type: 'match_winner',
                selection: 'draw',
                odds: parseFloat(odds.draw_od),
                last_updated: new Date().toISOString(),
              }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
              oddsStored++;
            }
            
            if (odds.away_od) {
              await supabase.from('soccer_odds').upsert({
                fixture_id: queueItem.fixture_id,
                market_type: 'match_winner',
                selection: 'away',
                odds: parseFloat(odds.away_od),
                last_updated: new Date().toISOString(),
              }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
              oddsStored++;
            }
            break;
          }
        }

        // Store Over/Under 2.5 odds (market type 3)
        for (const [key, oddsList] of Object.entries(oddsData.results)) {
          if (key.endsWith('_3') && Array.isArray(oddsList)) {
            for (const odds of oddsList as any[]) {
              const handicap = parseFloat(odds.handicap || '0');
              if (handicap >= 2.0 && handicap <= 2.5) {
                if (odds.over_od) {
                  await supabase.from('soccer_odds').upsert({
                    fixture_id: queueItem.fixture_id,
                    market_type: 'over_under_2.5',
                    selection: 'over',
                    odds: parseFloat(odds.over_od),
                    last_updated: new Date().toISOString(),
                  }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
                  oddsStored++;
                }
                if (odds.under_od) {
                  await supabase.from('soccer_odds').upsert({
                    fixture_id: queueItem.fixture_id,
                    market_type: 'over_under_2.5',
                    selection: 'under',
                    odds: parseFloat(odds.under_od),
                    last_updated: new Date().toISOString(),
                  }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
                  oddsStored++;
                }
                break;
              }
            }
            break;
          }
        }

        // Store Both Teams Score odds (market type 8)
        for (const [key, oddsList] of Object.entries(oddsData.results)) {
          if (key.endsWith('_8') && Array.isArray(oddsList) && oddsList.length > 0) {
            const odds = oddsList[0] as any;
            
            if (odds.home_od) {
              await supabase.from('soccer_odds').upsert({
                fixture_id: queueItem.fixture_id,
                market_type: 'both_teams_score',
                selection: 'yes',
                odds: parseFloat(odds.home_od),
                last_updated: new Date().toISOString(),
              }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
              oddsStored++;
            }
            
            if (odds.away_od) {
              await supabase.from('soccer_odds').upsert({
                fixture_id: queueItem.fixture_id,
                market_type: 'both_teams_score',
                selection: 'no',
                odds: parseFloat(odds.away_od),
                last_updated: new Date().toISOString(),
              }, { onConflict: 'fixture_id,market_type,selection', ignoreDuplicates: false });
              oddsStored++;
            }
            break;
          }
        }

        console.log(`Fixture ${queueItem.fixture_id}: Stored ${oddsStored} odds`);

        // Update fixture odds_fetched_at and odds_fetch_attempts
        await supabase
          .from('soccer_fixtures')
          .update({
            odds_fetched_at: new Date().toISOString(),
            odds_fetch_attempts: (queueItem.retry_count || 0) + 1
          })
          .eq('id', queueItem.fixture_id);

        // Mark queue item as completed
        await supabase.rpc('update_queue_status', {
          p_queue_id: queueItem.id,
          p_status: 'completed'
        });

        results.successful++;
        results.processed++;

      } catch (error: any) {
        console.error(`Error processing fixture ${queueItem.fixture_id}:`, error.message);
        
        // Mark as failed (will handle retry logic in the function)
        await supabase.rpc('update_queue_status', {
          p_queue_id: queueItem.id,
          p_status: 'failed',
          p_error: error.message
        });

        // Update fixture odds_fetch_attempts
        await supabase
          .from('soccer_fixtures')
          .update({
            odds_fetch_attempts: (queueItem.retry_count || 0) + 1
          })
          .eq('id', queueItem.fixture_id);

        results.failed++;
        results.processed++;
        results.errors.push(`Fixture ${queueItem.fixture_id}: ${error.message}`);
      }

      // Delay between requests
      await delay(DELAY_BETWEEN_REQUESTS);
    }

    // Record API calls
    await supabase.rpc('record_api_calls', {
      p_provider: PROVIDER,
      p_calls_made: results.apiCallsMade
    });

    // Update sync stats
    if (syncStatId) {
      await supabase
        .from('soccer_sync_stats')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          total_processed: results.successful,
          total_failed: results.failed,
          api_calls_made: results.apiCallsMade,
          metadata: {
            errors: results.errors.slice(0, 10) // Store first 10 errors
          }
        })
        .eq('id', syncStatId);
    }

    console.log(`\nOdds queue processing completed:`);
    console.log(`- Processed: ${results.processed}`);
    console.log(`- Successful: ${results.successful}`);
    console.log(`- Failed: ${results.failed}`);
    console.log(`- API calls: ${results.apiCallsMade}`);

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: any) {
    console.error("Queue processing error:", error);

    // Update sync stats with error
    if (syncStatId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      await supabase
        .from('soccer_sync_stats')
        .update({
          status: 'failed',
          completed_at: new Date().toISOString(),
          error_message: error.message
        })
        .eq('id', syncStatId);
    }

    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});