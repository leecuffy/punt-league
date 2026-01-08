import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseKey);

    const results = [];

    // Get ongoing Premier League matches that need updates
    const { data: fixtures, error: fixturesError } = await supabase
      .from("soccer_fixtures")
      .select(`
        id,
        home_team_id,
        away_team_id,
        status,
        home_score,
        away_score,
        start_time,
        league_name
      `)
      .eq("league_name", "England Premier League")
      .in("status", ["1H", "HT", "2H", "FT"])
      .gte("start_time", new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString())
      .order("start_time", { ascending: false })
      .limit(20);

    if (fixturesError) throw fixturesError;
    if (!fixtures || fixtures.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No matches to update", processed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get team names
    const teamIds = [...new Set(fixtures.flatMap((f) => [f.home_team_id, f.away_team_id]))];
    const { data: teams } = await supabase
      .from("soccer_teams")
      .select("id, name")
      .in("id", teamIds);

    const teamMap = new Map(teams?.map((t) => [t.id, t.name]) || []);

    // Get sport image for football
    const { data: image } = await supabase
      .from("sport_images")
      .select("url")
      .eq("sport_type", "football")
      .eq("category", "action_shot")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    const imageUrl = image?.url || "https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg";

    for (const fixture of fixtures) {
      const homeTeam = teamMap.get(fixture.home_team_id) || "Home";
      const awayTeam = teamMap.get(fixture.away_team_id) || "Away";

      // Check for halftime update
      if (fixture.status === "HT" && fixture.home_score !== null && fixture.away_score !== null) {
        const posted = await checkIfPosted(supabase, fixture.id, "halftime");
        if (!posted) {
          await postMatchUpdate(supabase, fixture, homeTeam, awayTeam, "halftime", imageUrl);
          results.push({ fixture_id: fixture.id, type: "halftime", posted: true });
        }
      }

      // Check for fulltime update
      if (fixture.status === "FT" && fixture.home_score !== null && fixture.away_score !== null) {
        const posted = await checkIfPosted(supabase, fixture.id, "fulltime");
        if (!posted) {
          await postMatchUpdate(supabase, fixture, homeTeam, awayTeam, "fulltime", imageUrl);
          results.push({ fixture_id: fixture.id, type: "fulltime", posted: true });
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, processed: results.length, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error posting live updates:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function checkIfPosted(supabase: any, fixtureId: number, updateType: string): Promise<boolean> {
  const { data } = await supabase
    .from("match_update_posts")
    .select("id")
    .eq("fixture_id", fixtureId)
    .eq("update_type", updateType)
    .maybeSingle();

  return !!data;
}

async function postMatchUpdate(
  supabase: any,
  fixture: any,
  homeTeam: string,
  awayTeam: string,
  updateType: string,
  imageUrl: string
) {
  const score = `${fixture.home_score}-${fixture.away_score}`;
  const isHalftime = updateType === "halftime";

  // Generate match hashtags
  const homeHashtag = homeTeam.replace(/\s+/g, "");
  const awayHashtag = awayTeam.replace(/\s+/g, "");
  const matchHashtag = `${homeHashtag}${awayHashtag}`;

  // Create content based on update type
  let title, content;

  if (isHalftime) {
    title = `⚽ HALFTIME: ${homeTeam} ${score} ${awayTeam}`;
    content = `🔴 LIVE SCORE UPDATE\n\n⚽ ${homeTeam} ${score} ${awayTeam}\n⏱️ Halftime\n\n`;

    if (fixture.home_score > fixture.away_score) {
      content += `${homeTeam} lead at the break! Can they hold on in the second half?`;
    } else if (fixture.away_score > fixture.home_score) {
      content += `${awayTeam} ahead at halftime! ${homeTeam} need a response in the second half.`;
    } else {
      content += `All square at the break! Everything to play for in the second half.`;
    }

    content += `\n\nFollow all the action on PuntLeague! 📱\n\n#PremierLeague #${homeHashtag} #${awayHashtag} #${matchHashtag} #LiveScore #Football #PuntLeague #Halftime`;
  } else {
    title = `🏁 FULLTIME: ${homeTeam} ${score} ${awayTeam}`;
    content = `�� FULLTIME RESULT\n\n⚽ ${homeTeam} ${score} ${awayTeam}\n\n`;

    if (fixture.home_score > fixture.away_score) {
      content += `✅ Victory for ${homeTeam} at home!\n\n${homeTeam} secure all three points with a solid performance. ${awayTeam} fought hard but couldn't find a way back.`;
    } else if (fixture.away_score > fixture.home_score) {
      content += `✅ Away win for ${awayTeam}!\n\n${awayTeam} take all three points on the road with an impressive display. ${homeTeam} will be disappointed not to capitalize on home advantage.`;
    } else {
      content += `🤝 Points shared!\n\nBoth teams take a point from an entertaining encounter. ${homeTeam} and ${awayTeam} couldn't be separated.`;
    }

    content += `\n\nCheck out all the latest results on PuntLeague! 📱\n\n#PremierLeague #${homeHashtag} #${awayHashtag} #${matchHashtag} #Fulltime #Football #PuntLeague #MatchResult`;
  }

  // Create news insight
  const { data: insight, error: insightError } = await supabase
    .from("news_insights")
    .insert({
      title,
      content,
      image_url: imageUrl,
      is_featured: true,
      published_at: new Date().toISOString(),
      ai_generated: false,
      quality_score: 9.0,
    })
    .select()
    .single();

  if (insightError) throw insightError;

  // Post to Facebook
  const postUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/post-to-facebook`;
  const postResponse = await fetch(postUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify({ insight_id: insight.id }),
  });

  let postId = null;
  if (postResponse.ok) {
    const postResult = await postResponse.json();
    postId = postResult.post_id;
  }

  // Record the update
  await supabase.from("match_update_posts").insert({
    fixture_id: fixture.id,
    update_type: updateType,
    home_score: fixture.home_score,
    away_score: fixture.away_score,
    post_id: postId,
    insight_id: insight.id,
  });
}