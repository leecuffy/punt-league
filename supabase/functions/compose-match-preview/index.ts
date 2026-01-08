import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface MatchPreviewRequest {
  fixture_id: number;
  schedule_for_9am?: boolean;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { fixture_id, schedule_for_9am = true }: MatchPreviewRequest = await req.json();

    const { data: fixture, error: fixtureError } = await supabase
      .from("soccer_fixtures")
      .select(`
        *,
        home_team:soccer_teams!soccer_fixtures_home_team_id_fkey(id, name, badge_url),
        away_team:soccer_teams!soccer_fixtures_away_team_id_fkey(id, name, badge_url)
      `)
      .eq("id", fixture_id)
      .single();

    if (fixtureError || !fixture) {
      throw new Error("Fixture not found");
    }

    const { data: homeStanding } = await supabase
      .from("league_standings")
      .select("*")
      .eq("team_id", fixture.home_team_id)
      .eq("league_name", fixture.league_name)
      .order("last_updated", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: awayStanding } = await supabase
      .from("league_standings")
      .select("*")
      .eq("team_id", fixture.away_team_id)
      .eq("league_name", fixture.league_name)
      .order("last_updated", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: homeForm } = await supabase
      .from("team_form_detailed")
      .select("*")
      .eq("team_id", fixture.home_team_id)
      .maybeSingle();

    const { data: awayForm } = await supabase
      .from("team_form_detailed")
      .select("*")
      .eq("team_id", fixture.away_team_id)
      .maybeSingle();

    const { data: homeInjuries } = await supabase
      .from("team_injuries")
      .select("player_name, status")
      .eq("team_id", fixture.home_team_id)
      .in("status", ["out", "doubtful"]);

    const { data: awayInjuries } = await supabase
      .from("team_injuries")
      .select("player_name, status")
      .eq("team_id", fixture.away_team_id)
      .in("status", ["out", "doubtful"]);

    const previewContent = composePreviewText(
      fixture,
      homeStanding,
      awayStanding,
      homeForm,
      awayForm,
      homeInjuries || [],
      awayInjuries || []
    );

    const matchDate = new Date(fixture.start_time);
    const matchDay = new Date(matchDate);
    matchDay.setHours(9, 0, 0, 0);

    const { data: preview, error: previewError } = await supabase
      .from("match_preview_data")
      .upsert({
        fixture_id: fixture.id,
        preview_title: previewContent.title,
        preview_content: previewContent.content,
        preview_summary: previewContent.summary,
        home_position: homeStanding?.position || null,
        away_position: awayStanding?.position || null,
        home_points: homeStanding?.points || null,
        away_points: awayStanding?.points || null,
        home_form: homeForm?.last_5_results || null,
        away_form: awayForm?.last_5_results || null,
        key_injuries_home: homeInjuries?.map((i) => i.player_name) || [],
        key_injuries_away: awayInjuries?.map((i) => i.player_name) || [],
        match_importance: previewContent.importance,
        betting_insight: previewContent.bettingInsight,
        scheduled_post_time: schedule_for_9am ? matchDay.toISOString() : null,
        status: schedule_for_9am ? "scheduled" : "draft",
        generated_at: new Date().toISOString(),
      }, {
        onConflict: "fixture_id",
        ignoreDuplicates: false,
      })
      .select()
      .single();

    if (previewError) {
      throw new Error(`Failed to save preview: ${previewError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        preview_id: preview.id,
        fixture_id: fixture.id,
        scheduled_for: schedule_for_9am ? matchDay.toISOString() : null,
        preview_content: previewContent.content,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error composing match preview:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

function composePreviewText(
  fixture: any,
  homeStanding: any,
  awayStanding: any,
  homeForm: any,
  awayForm: any,
  homeInjuries: any[],
  awayInjuries: any[]
) {
  const homeName = fixture.home_team.name;
  const awayName = fixture.away_team.name;
  const league = fixture.league_name;

  const matchDate = new Date(fixture.start_time);
  const dateStr = matchDate.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const timeStr = matchDate.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const homeHashtag = homeName.replace(/\s+/g, "");
  const awayHashtag = awayName.replace(/\s+/g, "");

  const title = `⚽ ${league} Preview: ${homeName} vs ${awayName}`;

  let content = `⚽ ${league.toUpperCase()} PREVIEW\n\n`;
  content += `${homeName} 🆚 ${awayName}\n`;
  content += `📅 ${dateStr}\n`;
  content += `⏰ ${timeStr}\n\n`;

  if (homeStanding && awayStanding) {
    const homePos = getPositionSuffix(homeStanding.position);
    const awayPos = getPositionSuffix(awayStanding.position);

    content += `📊 LEAGUE POSITIONS\n`;
    content += `🏠 ${homeName}: ${homePos} (${homeStanding.points} pts)\n`;
    content += `✈️ ${awayName}: ${awayPos} (${awayStanding.points} pts)\n\n`;

    const pointsDiff = Math.abs(homeStanding.points - awayStanding.points);
    if (pointsDiff <= 3 && (homeStanding.position > 15 || awayStanding.position > 15)) {
      content += `🔥 CRUCIAL MATCH: Both teams in relegation battle!\n\n`;
    } else if (pointsDiff <= 3 && (homeStanding.position <= 4 || awayStanding.position <= 4)) {
      content += `🏆 TOP 4 CLASH: Champions League spots on the line!\n\n`;
    }
  }

  if (homeForm || awayForm) {
    content += `📈 RECENT FORM (Last 5)\n`;

    if (homeForm) {
      const formStr = formatFormString(homeForm.last_5_results);
      content += `🏠 ${homeName}: ${formStr}\n`;

      if (homeForm.current_streak_count >= 3) {
        const streakText = homeForm.current_streak_type === "win" ? "winning" : homeForm.current_streak_type === "loss" ? "losing" : "drawing";
        content += `   ${homeForm.current_streak_count} game ${streakText} streak\n`;
      }
    }

    if (awayForm) {
      const formStr = formatFormString(awayForm.last_5_results);
      content += `✈️ ${awayName}: ${formStr}\n`;

      if (awayForm.current_streak_count >= 3) {
        const streakText = awayForm.current_streak_type === "win" ? "winning" : awayForm.current_streak_type === "loss" ? "losing" : "drawing";
        content += `   ${awayForm.current_streak_count} game ${streakText} streak\n`;
      }
    }

    content += "\n";
  }

  if (homeInjuries.length > 0 || awayInjuries.length > 0) {
    content += `🏥 TEAM NEWS\n`;

    if (homeInjuries.length > 0) {
      const keyInjuries = homeInjuries.slice(0, 3);
      content += `🏠 ${homeName}: ${keyInjuries.map((i) => i.player_name).join(", ")} ${homeInjuries.length > 1 ? "unavailable" : "out"}\n`;
    }

    if (awayInjuries.length > 0) {
      const keyInjuries = awayInjuries.slice(0, 3);
      content += `✈️ ${awayName}: ${keyInjuries.map((i) => i.player_name).join(", ")} ${awayInjuries.length > 1 ? "unavailable" : "out"}\n`;
    }

    content += "\n";
  }

  let bettingInsight = "";
  if (homeForm && awayForm) {
    const homeWins = (homeForm.last_5_results.match(/W/g) || []).length;
    const awayWins = (awayForm.last_5_results.match(/W/g) || []).length;

    if (homeWins >= 4) {
      bettingInsight = `${homeName} are in exceptional form and will be confident of victory at home.`;
    } else if (awayWins >= 4) {
      bettingInsight = `${awayName}'s strong away form makes them dangerous visitors.`;
    } else if (homeStanding && awayStanding && Math.abs(homeStanding.position - awayStanding.position) <= 2) {
      bettingInsight = "A closely matched contest - expect a tight affair with both teams fighting for every point.";
    } else {
      bettingInsight = "Form and league position suggest an intriguing battle.";
    }
  }

  content += `💡 BETTING INSIGHT\n${bettingInsight}\n\n`;

  content += `📱 Get all the latest odds and place your bets on PuntLeague!\n\n`;
  content += `#PremierLeague #${homeHashtag} #${awayHashtag} #${homeHashtag}${awayHashtag} #Football #PuntLeague #MatchPreview #BettingTips`;

  const summary = `${homeName} (${homeStanding?.position || "?"}th) host ${awayName} (${awayStanding?.position || "?"}th) in the ${league}`;

  const importance = determineMatchImportance(homeStanding, awayStanding);

  return {
    title,
    content,
    summary,
    importance,
    bettingInsight,
  };
}

function getPositionSuffix(pos: number): string {
  const j = pos % 10;
  const k = pos % 100;

  if (j === 1 && k !== 11) return `${pos}st`;
  if (j === 2 && k !== 12) return `${pos}nd`;
  if (j === 3 && k !== 13) return `${pos}rd`;
  return `${pos}th`;
}

function formatFormString(form: string): string {
  if (!form) return "";

  return form
    .split("")
    .map((r) => {
      if (r === "W") return "✅";
      if (r === "D") return "🟨";
      if (r === "L") return "❌";
      return r;
    })
    .join(" ");
}

function determineMatchImportance(homeStanding: any, awayStanding: any): string {
  if (!homeStanding || !awayStanding) return "Regular Match";

  const homePos = homeStanding.position;
  const awayPos = awayStanding.position;

  if (homePos <= 2 || awayPos <= 2) return "Title Race";
  if (homePos <= 4 || awayPos <= 4) return "Top 4 Race";
  if (homePos >= 18 || awayPos >= 18) return "Relegation Battle";
  if (homePos >= 15 || awayPos >= 15) return "Survival Fight";

  return "Mid-table Clash";
}
