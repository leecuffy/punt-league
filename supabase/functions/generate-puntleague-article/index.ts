import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ArticleRequest {
  sport_type: string;
  template_name?: string;
  source_articles?: string[]; // Array of news_article IDs
  trigger_source?: "manual" | "scheduled" | "trending";
  context_data?: Record<string, any>; // Event details like match, teams, odds, etc.
  ai_provider?: "openai" | "anthropic";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Initialize Supabase client
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse request
    const requestData: ArticleRequest = await req.json();
    const {
      sport_type,
      template_name,
      source_articles = [],
      trigger_source = "manual",
      context_data = {},
      ai_provider = "openai",
    } = requestData;

    // Get AI API keys from credentials table
    const { data: apiCreds, error: credsError } = await supabase
      .from("api_credentials")
      .select("*")
      .eq("service_name", ai_provider)
      .eq("is_active", true)
      .maybeSingle();

    if (credsError || !apiCreds) {
      throw new Error(`No active ${ai_provider} credentials found`);
    }

    const apiKey = apiCreds.api_key;

    // Get article template
    const { data: template, error: templateError } = await supabase
      .from("ai_article_templates")
      .select("*")
      .eq("sport_type", sport_type)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (templateError || !template) {
      throw new Error(`No active template found for sport: ${sport_type}`);
    }

    // Create AI generation job
    const { data: job, error: jobError } = await supabase
      .from("ai_generation_jobs")
      .insert({
        job_type: "article",
        sport_type,
        trigger_source,
        source_articles: source_articles,
        ai_provider,
        ai_model:
          ai_provider === "openai" ? "gpt-4o-mini" : "claude-3-5-sonnet-20241022",
        temperature: 0.7,
        max_tokens: template.target_word_count * 2, // Rough estimate
        status: "processing",
        started_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (jobError) {
      throw new Error(`Failed to create job: ${jobError.message}`);
    }

    // Build prompt from template
    let userPrompt = template.user_prompt_template;
    for (const [key, value] of Object.entries(context_data)) {
      userPrompt = userPrompt.replace(
        new RegExp(`{{${key}}}`, "g"),
        String(value)
      );
    }

    // Replace target_word_count placeholder
    userPrompt = userPrompt.replace(
      /{{target_word_count}}/g,
      String(template.target_word_count)
    );

    const startTime = Date.now();
    let generatedContent: any = {};
    let tokensUsed = 0;
    let costUsd = 0;

    // Generate content using AI
    if (ai_provider === "openai") {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: template.system_prompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: template.target_word_count * 2,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`OpenAI API error: ${error}`);
      }

      const data = await response.json();
      generatedContent = {
        title: extractTitle(data.choices[0].message.content),
        content: data.choices[0].message.content,
        raw_response: data,
      };

      tokensUsed = data.usage.total_tokens;
      // OpenAI pricing: gpt-4o-mini: $0.15/1M input, $0.60/1M output
      const inputCost = (data.usage.prompt_tokens / 1000000) * 0.15;
      const outputCost = (data.usage.completion_tokens / 1000000) * 0.6;
      costUsd = inputCost + outputCost;
    } else {
      // Anthropic Claude
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: template.target_word_count * 2,
          temperature: 0.7,
          system: template.system_prompt,
          messages: [{ role: "user", content: userPrompt }],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Anthropic API error: ${error}`);
      }

      const data = await response.json();
      const content = data.content[0].text;

      generatedContent = {
        title: extractTitle(content),
        content: content,
        raw_response: data,
      };

      tokensUsed = data.usage.input_tokens + data.usage.output_tokens;
      // Claude pricing: $3/M input, $15/M output
      const inputCost = (data.usage.input_tokens / 1000000) * 3;
      const outputCost = (data.usage.output_tokens / 1000000) * 15;
      costUsd = inputCost + outputCost;
    }

    const generationTime = Date.now() - startTime;

    // Calculate quality score (simple heuristic)
    const qualityScore = calculateQualityScore(
      generatedContent.content,
      template.target_word_count
    );

    // Update job with results
    await supabase
      .from("ai_generation_jobs")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        generated_content: generatedContent,
        quality_score: qualityScore,
        generation_time_ms: generationTime,
        tokens_used: tokensUsed,
        cost_usd: costUsd,
        needs_review: qualityScore < 7,
      })
      .eq("id", job.id);

    // Optionally auto-publish high-quality content
    let insightId = null;
    if (qualityScore >= 8) {
      const { data: insight, error: insightError } = await supabase
        .from("news_insights")
        .insert({
          title: generatedContent.title,
          summary: truncateText(generatedContent.content, 200),
          content: generatedContent.content,
          category: mapSportToCategory(sport_type),
          insight_type: "analysis",
          ai_generated: true,
          ai_job_id: job.id,
          ai_model_used: job.ai_model,
          generation_cost_usd: costUsd,
          quality_score: qualityScore,
          content_sources: source_articles.map((id) => ({
            source_id: id,
            source_type: "news_article",
          })),
        })
        .select()
        .single();

      if (!insightError && insight) {
        insightId = insight.id;

        // Update job with published insight ID
        await supabase
          .from("ai_generation_jobs")
          .update({ published_insight_id: insightId })
          .eq("id", job.id);

        // Create content source attributions
        for (const sourceId of source_articles) {
          await supabase.from("article_content_sources").insert({
            ai_job_id: job.id,
            insight_id: insightId,
            source_type: "news_article",
            source_id: sourceId,
          });
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        job_id: job.id,
        insight_id: insightId,
        quality_score: qualityScore,
        cost_usd: costUsd,
        generation_time_ms: generationTime,
        needs_review: qualityScore < 7,
        content: generatedContent,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error generating article:", error);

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

// Helper functions

function extractTitle(content: string): string {
  // Extract first line or heading as title
  const lines = content.trim().split("\n");
  const firstLine = lines[0].replace(/^#+\s*/, "").trim();
  return firstLine.length > 100 ? firstLine.substring(0, 100) + "..." : firstLine;
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength).trim() + "...";
}

function calculateQualityScore(content: string, targetWordCount: number): number {
  let score = 10;

  const wordCount = content.split(/\s+/).length;
  const lengthDiff = Math.abs(wordCount - targetWordCount);
  const lengthDiffPercent = (lengthDiff / targetWordCount) * 100;

  // Penalize if too far from target length
  if (lengthDiffPercent > 50) score -= 3;
  else if (lengthDiffPercent > 30) score -= 2;
  else if (lengthDiffPercent > 15) score -= 1;

  // Check for British betting terms
  const bettingTerms = [
    "accumulator",
    "odds",
    "value",
    "form",
    "each way",
    "banker",
  ];
  const termsFound = bettingTerms.filter((term) =>
    content.toLowerCase().includes(term)
  ).length;
  if (termsFound < 2) score -= 1;

  // Check for engaging language
  const engagementMarkers = ["!", "?", "massive", "huge", "great", "brilliant"];
  const markersFound = engagementMarkers.filter((marker) =>
    content.toLowerCase().includes(marker)
  ).length;
  if (markersFound === 0) score -= 1;

  // Check for structured content (line breaks, paragraphs)
  const paragraphs = content.split("\n\n").length;
  if (paragraphs < 2) score -= 1;

  return Math.max(1, Math.min(10, score));
}

function mapSportToCategory(sportType: string): string {
  const mapping: Record<string, string> = {
    football: "football",
    horse_racing: "racing",
    darts: "other",
    rugby: "other",
    combat_sports: "other",
    cricket: "cricket",
    all_sports: "general",
  };
  return mapping[sportType] || "general";
}
