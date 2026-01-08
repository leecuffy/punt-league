import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const BETSAPI_BASE = "https://api.betsapi.com/v1";
const DELAY_BETWEEN_REQUESTS = 350;
const DELAY_BETWEEN_BATCHES = 2000;
const BATCH_SIZE = 50;
const PROVIDER = "betsapi";
const MAX_EXECUTION_TIME = 50000;

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const FILTER_KEYWORDS = {
  women: [
    'women', "women's", 'womens', 'ladies', 'girls', 'female', 'feminine',
    'feminino', 'femminile', 'femenino', 'féminine', 'donne', 'damas',
    'frauen', 'vrouwen', 'kvinner', 'naiset', ' w ', '(w)'
  ],
  youth: [
    'u15', 'u16', 'u17', 'u18', 'u19', 'u20', 'u21', 'u23',
    'under-15', 'under-16', 'under-17', 'under-18', 'under-19', 'under-20',
    'under-21', 'under-23', 'under 15', 'under 16', 'under 17', 'under 18',
    'under 19', 'under 20', 'under 21', 'under 23',
    'youth league', 'junior', 'juniors', 'academy', 'juvenile', 'juvenil',
    'primavera', 'youth cup'
  ],
  amateur: [
    'reserve', 'reserves', 'development squad', 'amateur league',
    'testimonial', 'friendly', 'tercera rfef', 'rfef', 'eccellenza',
    'oberliga', 'kreisliga', 'landesliga', 'verbandsliga', 'bezirksliga',
    'promozione', 'dilettanti', 'fa vase', 'fa trophy',
    'highland league', 'lowland league',
    'national league north', 'national league south',
    'isthmian', 'northern premier', 'southern premier', 'southern league',
    'southern central', 'southern south', 'northern league',
    'evo-stik', 'pitching in', 'step 2', 'step 3', 'step 4', 'step 5',
    'combined counties', 'midland league', 'eastern counties',
    'united counties', 'hellenic league', 'wessex league', 'western league',
    'spartan south midlands', 'north west counties'
  ]
};

const PRIORITY_LEAGUES = [
  "Premier League",
  "Champions League",
  "Championship",
  "League One",
  "League Two",
  "National League",
  "FA Cup",
  "EFL Cup",
  "Carabao Cup",
  "League Cup",
  "Scottish Premiership",
  "Scottish Championship",
  "Scottish League One",
  "Scottish League Two",
  "La Liga",
  "Segunda Division",
  "Copa del Rey",
  "Bundesliga",
  "2. Bundesliga",
  "DFB-Pokal",
  "Serie A",
  "Serie B",
  "Coppa Italia",
  "Ligue 1",
  "Ligue 2",
  "Coupe de France",
  "Eredivisie",
  "Eerste Divisie",
  "KNVB Cup",
  "Primeira Liga",
  "Liga Portugal",
  "Taca de Portugal",
  "Europa League",
  "Conference League",
  "UEFA Super Cup",
  "Community Shield",
  "Welsh Premier",
  "Cymru Premier",
  "Welsh Cup",
  "Welsh Championship North",
  "Welsh Championship South",
  "Cymru North",
  "Cymru South",
  "JD Cymru North",
  "JD Cymru South",
];

function shouldFilterFixture(fixture: any): { filtered: boolean; reason?: string } {
  const leagueName = (fixture.league?.name || '').toLowerCase();
  const homeName = (fixture.home?.name || '').toLowerCase();
  const awayName = (fixture.away?.name || '').toLowerCase();

  const esportsKeywords = ['esoccer', 'esport', 'e-sport', 'e-soccer', 'fifa', 'efootball', 'e-football', 'cyber', 'virtual'];
  if (esportsKeywords.some(keyword => leagueName.includes(keyword) || homeName.includes(keyword) || awayName.includes(keyword))) {
    return { filtered: true, reason: 'esports' };
  }

  if (FILTER_KEYWORDS.women.some(keyword => leagueName.includes(keyword))) {
    return { filtered: true, reason: 'women' };
  }

  if (FILTER_KEYWORDS.youth.some(keyword => leagueName.includes(keyword))) {
    return { filtered: true, reason: 'youth' };
  }

  if (FILTER_KEYWORDS.amateur.some(keyword => leagueName.includes(keyword))) {
    const majorCompetitions = [
      'premier league', 'championship', 'league one', 'league two', 'national league',
      'champions league', 'europa league', 'conference league',
      'fa cup', 'carabao', 'efl cup', 'league cup', 'community shield',
      'la liga', 'primera', 'segunda', 'copa del rey',
      'bundesliga', 'dfb-pokal', 'dfb pokal', 'supercup',
      'serie a', 'serie b', 'coppa italia',
      'ligue 1', 'ligue 2', 'coupe de france',
      'eredivisie', 'eerste divisie', 'knvb',
      'primeira liga', 'liga portugal', 'taca de portugal',
      'scottish premiership', 'scottish championship', 'scottish league',
      'welsh premier', 'cymru premier', 'welsh championship', 'cymru north', 'cymru south', 'welsh cup', 'faw cup'
    ];

    if (majorCompetitions.some(comp => leagueName.includes(comp))) {
      return { filtered: false };
    }

    return { filtered: true, reason: 'amateur' };
  }

  return { filtered: false };
}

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

    const { data: syncStat, error: syncStatError } = await supabase
      .from('soccer_sync_stats')
      .insert({
        sync_type: 'fixtures',
        status: 'running',
        started_at: new Date().toISOString()
      })
      .select()
      .single();

    if (!syncStatError && syncStat) {
      syncStatId = syncStat.id;
    }

    const url = new URL(req.url);
    const daysAhead = parseInt(url.searchParams.get("daysAhead") || "3");

    console.log(`Starting multi-batch sync: daysAhead=${daysAhead}`);

    const { data: availabilityCheck } = await supabase.rpc('check_api_calls_available', {
      p_provider: PROVIDER,
      p_calls_needed: 1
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

    const now = Math.floor(Date.now() / 1000);
    const futureTime = now + (daysAhead * 24 * 60 * 60);

    const countryCodes = ['eu', 'gb', 'es', 'de', 'it', 'fr', 'nl', 'pt'];
    const daysToQuery = [];
    for (let i = 0; i < daysAhead; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      daysToQuery.push(date.toISOString().split('T')[0].replace(/-/g, ''));
    }

    console.log(`Fetching fixtures for ${countryCodes.length} countries across ${daysToQuery.length} days`);

    let allFixtures: any[] = [];
    let apiCallsMade = 0;

    for (const cc of countryCodes) {
      for (const queryDay of daysToQuery) {
        if (apiCallsMade >= 15) {
          console.log(`Reached initial fetch limit at ${apiCallsMade} calls`);
          break;
        }

        const apiUrl = `${BETSAPI_BASE}/events/upcoming?sport_id=1&token=${betsApiToken}&day=${queryDay}&cc=${cc}&skip_esports=1`;
        console.log(`Fetching: ${cc} on ${queryDay}`);

        try {
          const response = await fetch(apiUrl);
          apiCallsMade++;

          if (!response.ok) {
            console.error(`BetsAPI error for ${cc} ${queryDay}: ${response.status}`);
            await delay(DELAY_BETWEEN_REQUESTS);
            continue;
          }

          const data = await response.json();

          if (data.success && data.results && data.results.length > 0) {
            allFixtures.push(...data.results);
            console.log(`Fetched ${data.results.length} fixtures from ${cc} on ${queryDay}`);
          } else {
            console.log(`No fixtures for ${cc} on ${queryDay}`);
          }

          await delay(DELAY_BETWEEN_REQUESTS);
        } catch (error) {
          console.error(`Error fetching ${cc} ${queryDay}:`, error);
          await delay(DELAY_BETWEEN_REQUESTS);
        }
      }

      if (apiCallsMade >= 15) break;
    }

    console.log(`Total fixtures fetched: ${allFixtures.length} using ${apiCallsMade} calls`);

    let filteredCounts = {
      women: 0,
      youth: 0,
      amateur: 0,
      esports: 0
    };

    let countryFilteredCount = 0;
    const qualityFixtures = allFixtures.filter((f: any) => {
      const filterResult = shouldFilterFixture(f);
      if (filterResult.filtered) {
        if (filterResult.reason === 'women') filteredCounts.women++;
        else if (filterResult.reason === 'youth') filteredCounts.youth++;
        else if (filterResult.reason === 'amateur') filteredCounts.amateur++;
        else if (filterResult.reason === 'esports') filteredCounts.esports++;
        return false;
      }

      const targetCountries = ['gb', 'en', 'uk', 'es', 'de', 'it', 'fr', 'nl', 'pt', 'eu', 'wa', 'england', 'scotland', 'wales', 'spain', 'germany', 'italy', 'france', 'netherlands', 'portugal', 'europe', 'international'];
      const leagueCountry = (f.league?.cc || '').toLowerCase();

      if (!targetCountries.includes(leagueCountry)) {
        countryFilteredCount++;
        return false;
      }
      return true;
    });

    console.log(`Country filtered: ${countryFilteredCount}`);

    console.log(`Filtered out - Women: ${filteredCounts.women}, Youth: ${filteredCounts.youth}, Amateur: ${filteredCounts.amateur}, Esports: ${filteredCounts.esports}`);

    const filteredByTime = qualityFixtures.filter((f: any) => f.time >= now && f.time <= futureTime);
    console.log(`After time filter: ${filteredByTime.length} fixtures`);

    const prioritized = filteredByTime.sort((a: any, b: any) => {
      const aLeague = a.league?.name || '';
      const bLeague = b.league?.name || '';
      const aPriority = PRIORITY_LEAGUES.findIndex(l => aLeague.includes(l));
      const bPriority = PRIORITY_LEAGUES.findIndex(l => bLeague.includes(l));
      if (aPriority !== -1 && bPriority !== -1) return aPriority - bPriority;
      if (aPriority !== -1) return -1;
      if (bPriority !== -1) return 1;
      return a.time - b.time;
    });

    const results = {
      fixturesProcessed: 0,
      teamsProcessed: 0,
      leaguesProcessed: 0,
      queuedForOdds: 0,
      errors: [] as string[],
      totalFetched: allFixtures.length,
      totalFiltered: allFixtures.length - qualityFixtures.length,
      filterBreakdown: { ...filteredCounts, country: countryFilteredCount },
      totalQuality: filteredByTime.length,
      apiCallsMade,
      batchesProcessed: 0,
      leaguesSeen: [] as string[]
    };

    const totalBatches = Math.ceil(prioritized.length / BATCH_SIZE);
    console.log(`Processing ${prioritized.length} fixtures in ${totalBatches} batches of ${BATCH_SIZE}`);

    for (let batchNum = 0; batchNum < totalBatches; batchNum++) {
      const elapsed = Date.now() - startTime;
      if (elapsed > MAX_EXECUTION_TIME) {
        console.log(`Approaching timeout at ${elapsed}ms, stopping`);
        results.errors.push(`Stopped early to avoid timeout after ${batchNum} batches`);
        break;
      }

      const batchStart = batchNum * BATCH_SIZE;
      const batchEnd = Math.min(batchStart + BATCH_SIZE, prioritized.length);
      const batch = prioritized.slice(batchStart, batchEnd);

      console.log(`\nProcessing batch ${batchNum + 1}/${totalBatches} (${batch.length} fixtures)`);

      for (const fixture of batch) {
        try {
          if (fixture.league?.id) {
            const { data: existingLeague } = await supabase
              .from('league_info')
              .select('league_id, priority, name')
              .eq('league_id', fixture.league.id.toString())
              .maybeSingle();

            let leaguePriority: number;

            if (!existingLeague) {
              const leagueName = fixture.league.name || '';
              const leagueNameLower = leagueName.toLowerCase();
              const leagueCountry = (fixture.league.cc || '').toLowerCase();
              let calculatedPriority = 50;
              let isPriority = false;

              const leaguePatterns: [RegExp | string[], number][] = [
                [[/premier league/i, /epl/i], 1],
                [[/champions league/i, /ucl/i], 2],
                [[/championship/i, /efl championship/i], 3],
                [[/league one/i, /efl league one/i], 4],
                [[/league two/i, /efl league two/i], 5],
                [[/national league/i, /conference national/i, /vanarama national/i], 6],
                [[/fa cup/i], 7],
                [[/efl cup/i, /carabao/i, /league cup/i], 8],
                [[/community shield/i], 9],
                [[/scottish premiership/i, /spfl premiership/i], 11],
                [[/scottish championship/i, /spfl championship/i], 12],
                [[/scottish league one/i, /spfl league one/i], 13],
                [[/scottish league two/i, /spfl league two/i], 14],
                [[/la liga/i, /laliga/i, /primera division/i], 21],
                [[/bundesliga/i], 22],
                [[/serie a/i], 23],
                [[/ligue 1/i], 24],
                [[/eredivisie/i], 25],
                [[/primeira liga/i, /liga portugal/i, /liga nos/i], 26],
                [[/segunda division/i, /laliga2/i, /la liga 2/i], 27],
                [[/2\. bundesliga/i, /zweite bundesliga/i], 28],
                [[/serie b/i], 29],
                [[/ligue 2/i], 30],
                [[/copa del rey/i], 31],
                [[/coppa italia/i], 31],
                [[/dfb-pokal/i, /dfb pokal/i], 31],
                [[/coupe de france/i], 31],
                [[/knvb/i, /knvb beker/i], 31],
                [[/taca de portugal/i, /taça de portugal/i], 31],
                [[/europa league/i], 32],
                [[/conference league/i, /europa conference/i], 33],
                [[/eerste divisie/i], 34],
                [[/welsh premier/i, /cymru premier/i, /jd cymru premier/i], 36],
                [[/welsh cup/i, /faw cup/i, /nathaniel mg cup/i], 37],
                [[/welsh league/i, /cymru league/i], 39],
                [[/welsh championship/i, /cymru north/i, /cymru south/i, /jd cymru north/i, /jd cymru south/i], 40],
              ];

              for (const [patterns, priority] of leaguePatterns) {
                const patternsArray = Array.isArray(patterns) ? patterns : [patterns];
                for (const pattern of patternsArray) {
                  if (pattern instanceof RegExp) {
                    if (pattern.test(leagueName)) {
                      if (priority === 22 && /2\./i.test(leagueName)) continue;
                      if (priority === 23 && /serie b/i.test(leagueName)) continue;
                      if (priority === 24 && /ligue 2/i.test(leagueName)) continue;
                      if (priority === 32 && /conference/i.test(leagueName)) continue;
                      calculatedPriority = priority;
                      isPriority = true;
                      break;
                    }
                  }
                }
                if (isPriority) break;
              }

              if (!isPriority) {
                await supabase.from('soccer_excluded_leagues').upsert({
                  league_id: fixture.league.id,
                  league_name: leagueName,
                  reason: 'low_tier'
                }, { onConflict: 'league_id', ignoreDuplicates: true });
                console.log(`Excluding unrecognized league: ${leagueName} (${leagueCountry})`);
                continue;
              }

              await supabase.from('league_info').upsert({
                league_id: fixture.league.id.toString(),
                name: fixture.league.name || 'Unknown League',
                country: fixture.league.cc || 'Unknown',
                priority: calculatedPriority,
                is_popular: isPriority,
              }, { onConflict: 'league_id' });
              results.leaguesProcessed++;
              leaguePriority = calculatedPriority;
            } else {
              leaguePriority = existingLeague.priority;

              if (!leaguePriority || leaguePriority > 50 || leaguePriority === 999) {
                continue;
              }
            }
          } else {
            continue;
          }

          const { data: homeTeam } = await supabase
            .from('soccer_teams')
            .select('id')
            .eq('id', fixture.home.id)
            .maybeSingle();

          if (!homeTeam) {
            await supabase.from('soccer_teams').insert({
              id: fixture.home.id,
              name: fixture.home.name,
              country: fixture.home.cc || null,
              logo_url: fixture.home.image_id ? `https://assets.betsapi.com/v2/images/flags/${fixture.home.image_id}.png` : null,
            });
            results.teamsProcessed++;
          }

          const { data: awayTeam } = await supabase
            .from('soccer_teams')
            .select('id')
            .eq('id', fixture.away.id)
            .maybeSingle();

          if (!awayTeam) {
            await supabase.from('soccer_teams').insert({
              id: fixture.away.id,
              name: fixture.away.name,
              country: fixture.away.cc || null,
              logo_url: fixture.away.image_id ? `https://assets.betsapi.com/v2/images/flags/${fixture.away.image_id}.png` : null,
            });
            results.teamsProcessed++;
          }

          const startTime = new Date(fixture.time * 1000).toISOString();
          const { data: existingFixture } = await supabase
            .from('soccer_fixtures')
            .select('id, odds_fetched_at')
            .eq('id', fixture.id)
            .maybeSingle();

          const fixtureData = {
            id: fixture.id,
            league_name: fixture.league?.name || 'Unknown League',
            league_country: fixture.league?.cc || null,
            home_team_id: fixture.home.id,
            away_team_id: fixture.away.id,
            start_time: startTime,
            status: 'upcoming',
            last_updated: new Date().toISOString(),
            sync_priority: PRIORITY_LEAGUES.findIndex(l => (fixture.league?.name || '').includes(l)) + 1
          };

          if (existingFixture) {
            await supabase.from('soccer_fixtures').update(fixtureData).eq('id', fixture.id);
          } else {
            await supabase.from('soccer_fixtures').insert(fixtureData);
          }

          results.fixturesProcessed++;

          const leagueName = fixture.league?.name || 'Unknown';
          if (!results.leaguesSeen.includes(leagueName)) {
            results.leaguesSeen.push(leagueName);
          }

          if (!existingFixture || !existingFixture.odds_fetched_at) {
            const priority = fixtureData.sync_priority || 999;
            await supabase.rpc('add_to_sync_queue', {
              p_fixture_id: fixture.id,
              p_priority: priority
            });
            results.queuedForOdds++;
          }

        } catch (error: any) {
          results.errors.push(`Fixture ${fixture.id} error: ${error.message}`);
        }
      }

      results.batchesProcessed++;

      if (batchNum < totalBatches - 1) {
        console.log(`Waiting ${DELAY_BETWEEN_BATCHES}ms before next batch...`);
        await delay(DELAY_BETWEEN_BATCHES);
      }
    }

    await supabase.rpc('record_api_calls', {
      p_provider: PROVIDER,
      p_calls_made: apiCallsMade
    });

    if (syncStatId) {
      await supabase
        .from('soccer_sync_stats')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          total_fetched: allFixtures.length,
          total_filtered: allFixtures.length - qualityFixtures.length,
          total_processed: results.fixturesProcessed,
          total_failed: results.errors.length,
          api_calls_made: apiCallsMade,
          metadata: {
            filter_breakdown: results.filterBreakdown,
            batches_processed: results.batchesProcessed,
            queued_for_odds: results.queuedForOdds,
            leagues_count: results.leaguesSeen.length
          }
        })
        .eq('id', syncStatId);
    }

    // Trigger immediate odds processing if we queued any fixtures
    if (results.queuedForOdds > 0) {
      console.log(`Triggering immediate odds processing for ${results.queuedForOdds} fixtures...`);
      try {
        const oddsProcessUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/process-odds-queue`;
        const oddsResponse = await fetch(oddsProcessUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
            'Content-Type': 'application/json'
          }
        });
        if (oddsResponse.ok) {
          console.log('Odds processing triggered successfully');
        }
      } catch (error) {
        console.log('Failed to trigger odds processing (will be picked up by cron):', error);
      }
    }

    console.log(`\n=== SYNC COMPLETED ===`);
    console.log(`Fixtures processed: ${results.fixturesProcessed}`);
    console.log(`Teams processed: ${results.teamsProcessed}`);
    console.log(`Leagues processed: ${results.leaguesProcessed}`);
    console.log(`Queued for odds: ${results.queuedForOdds}`);
    console.log(`Batches: ${results.batchesProcessed}/${totalBatches}`);
    console.log(`Filter breakdown - Women: ${filteredCounts.women}, Youth: ${filteredCounts.youth}, Amateur: ${filteredCounts.amateur}, Esports: ${filteredCounts.esports}, Country: ${countryFilteredCount}`);
    console.log(`Leagues seen (${results.leaguesSeen.length}): ${results.leaguesSeen.slice(0, 20).join(', ')}${results.leaguesSeen.length > 20 ? '...' : ''}`);
    console.log(`========================`);

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Sync error:", error);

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
