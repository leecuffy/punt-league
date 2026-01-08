import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const RACING_API_BASE = "https://api.theracingapi.com/v1";
const DELAY_BETWEEN_REQUESTS = 500;

// Only allow UK and Ireland racing
const ALLOWED_COUNTRIES = ['GB', 'UK', 'ENGLAND', 'SCOTLAND', 'WALES', 'UNITED KINGDOM', 'IE', 'IRE', 'IRELAND'];

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Normalize country codes to GB or IE
function normalizeCountryCode(country: string): string {
  const upper = country.toUpperCase();

  // UK variations
  if (['UK', 'ENGLAND', 'SCOTLAND', 'WALES', 'UNITED KINGDOM'].includes(upper)) {
    return 'GB';
  }

  // Ireland variations
  if (['IRE', 'IRELAND'].includes(upper)) {
    return 'IE';
  }

  // Already normalized
  if (upper === 'GB' || upper === 'IE') {
    return upper;
  }

  // Default to GB if unclear
  return 'GB';
}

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
    const racingUsername = Deno.env.get("RACING_API_USERNAME") || "lEbo8n0moZ42L108qMhoMy8x";
    const racingPassword = Deno.env.get("RACING_API_PASSWORD") || "Id3WPeuAdWRDqRCeTwz5jvCJ";

    const auth = btoa(`${racingUsername}:${racingPassword}`);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const url = new URL(req.url);
    const day = url.searchParams.get("day") || "today";
    const maxRaces = parseInt(url.searchParams.get("maxRaces") || "100");

    const apiUrl = `${RACING_API_BASE}/racecards/standard?day=${day}`;
    const response = await fetch(apiUrl, {
      headers: { "Authorization": `Basic ${auth}`, "Content-Type": "application/json" },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Racing API error (${response.status}): ${errorText}`);
      throw new Error(`Racing API error (${response.status}): ${errorText || response.statusText}`);
    }

    const data = await response.json();

    // Filter for UK and Ireland only
    const allRacecards = data?.racecards || [];
    const racecards = allRacecards
      .filter((card: any) => {
        const region = (card.region || 'GB').toUpperCase();
        return ALLOWED_COUNTRIES.includes(region);
      })
      .slice(0, maxRaces);

    const results = {
      day,
      racesProcessed: 0,
      runnersProcessed: 0,
      errors: [] as string[],
      filteredOut: allRacecards.length - racecards.length,
    };

    for (const racecard of racecards) {
      try {
        await delay(DELAY_BETWEEN_REQUESTS);

        const { data: existingVenue } = await supabase
          .from('racing_venues')
          .select('id')
          .eq('name', racecard.course)
          .maybeSingle();

        let venueId = existingVenue?.id;

        if (!venueId) {
          const { data: newVenue, error: venueError } = await supabase
            .from('racing_venues')
            .insert({
              name: racecard.course,
              country: normalizeCountryCode(racecard.region || 'GB'),
              track_type: racecard.surface || 'Turf',
            })
            .select('id')
            .single();

          if (venueError) {
            results.errors.push(`Venue error: ${venueError.message}`);
            continue;
          }
          venueId = newVenue.id;
        }

        const { data: existingMeeting } = await supabase
          .from('race_meetings')
          .select('id')
          .eq('venue_id', venueId)
          .eq('meeting_date', racecard.date)
          .maybeSingle();

        let meetingId = existingMeeting?.id;

        if (!meetingId) {
          const { data: newMeeting, error: meetingError } = await supabase
            .from('race_meetings')
            .insert({
              venue_id: venueId,
              meeting_date: racecard.date,
              ground_condition: racecard.going || 'Good',
              total_races: 1,
            })
            .select('id')
            .single();

          if (meetingError) {
            results.errors.push(`Meeting error: ${meetingError.message}`);
            continue;
          }
          meetingId = newMeeting.id;
        } else {
          await supabase
            .from('race_meetings')
            .update({
              ground_condition: racecard.going || 'Good',
            })
            .eq('id', meetingId);
        }

        const postTimeString = racecard.off_dt;

        const { data: existingRace } = await supabase
          .from('races')
          .select('id, status')
          .eq('meeting_id', meetingId)
          .eq('post_time', postTimeString)
          .maybeSingle();

        let raceId = existingRace?.id;

        const raceData = {
          meeting_id: meetingId,
          post_time: postTimeString,
          status: 'upcoming',
          race_name: racecard.race_name || 'Unknown Race',
          distance: racecard.distance || '',
          runners_count: parseInt(racecard.field_size || '0'),
          race_number: 1,
          external_id: racecard.race_id || null,
        };

        const settledStatuses = ['result', 'off', 'live'];
        const isSettled = existingRace?.status && settledStatuses.includes(existingRace.status);

        if (raceId) {
          if (isSettled) {
            const { status, ...raceDataWithoutStatus } = raceData;
            await supabase
              .from('races')
              .update(raceDataWithoutStatus)
              .eq('id', raceId);
          } else {
            await supabase
              .from('races')
              .update(raceData)
              .eq('id', raceId);
          }
        } else {
          const { data: newRace, error: raceError } = await supabase
            .from('races')
            .insert(raceData)
            .select('id')
            .single();

          if (raceError) {
            results.errors.push(`Race error: ${raceError.message}`);
            continue;
          }
          raceId = newRace.id;
        }

        results.racesProcessed++;

        if (racecard.runners && Array.isArray(racecard.runners) && !isSettled) {
          // Use UPSERT to maintain stable runner IDs across syncs
          // This prevents foreign key violations when users bet on runners
          for (let i = 0; i < racecard.runners.length; i++) {
            const runner = racecard.runners[i];

            const allOdds = runner.odds && runner.odds.length > 0
              ? runner.odds.map((o: any) => parseFloat(o.decimal))
              : [1.0];

            const bestOdds = Math.max(...allOdds);
            const currentOdds = allOdds[0];

            // CRITICAL: Use upsert with onConflict to keep IDs stable
            await supabase.from('race_runners').upsert({
              race_id: raceId,
              runner_number: i + 1,
              horse_name: runner.horse || 'Unknown',
              jockey_name: runner.jockey || 'Unknown',
              jockey_claim: null,
              trainer_name: runner.trainer || 'Unknown',
              weight: runner.lbs || '',
              age: parseInt(runner.age || '0'),
              form: runner.form || '',
              odds: decimalToUKFractional(currentOdds),
              odds_decimal: currentOdds,
              best_odds: bestOdds.toFixed(2),
              silk_colors: {
                primary: '#0066CC',
                secondary: '#FFFFFF',
                pattern: 'solid',
              },
              horse_id: runner.horse_id || '',
              is_favorite: false,
              updated_at: new Date().toISOString(),
            }, {
              onConflict: 'race_id,runner_number',
              ignoreDuplicates: false,
            });

            results.runnersProcessed++;
          }

          // Remove any runners that no longer exist (e.g., withdrawn horses)
          const currentRunnerNumbers = racecard.runners.map((_: any, i: number) => i + 1);
          await supabase
            .from('race_runners')
            .delete()
            .eq('race_id', raceId)
            .not('runner_number', 'in', `(${currentRunnerNumbers.join(',')})`);
        }
      } catch (error) {
        results.errors.push(`Race error: ${error.message}`);
      }
    }

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
