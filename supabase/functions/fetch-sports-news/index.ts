import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface BingNewsArticle {
  name: string;
  description: string;
  url: string;
  image?: {
    thumbnail?: {
      contentUrl: string;
    };
  };
  provider: Array<{
    name: string;
  }>;
  datePublished: string;
}

interface BingNewsResponse {
  value: BingNewsArticle[];
}

interface NewsAPIArticle {
  title: string;
  description: string;
  url: string;
  urlToImage?: string;
  source: {
    name: string;
  };
  publishedAt: string;
  content?: string;
}

interface NewsAPIResponse {
  articles: NewsAPIArticle[];
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const SPORT_QUERIES = {
  football: 'Premier League OR football OR soccer',
  racing: 'horse racing OR racing tips',
  boxing: 'boxing OR UFC OR MMA',
  rugby: 'rugby union OR rugby league',
  cricket: 'cricket OR test match',
  darts: 'darts OR PDC'
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: newsApiCreds } = await supabase
      .from('api_credentials')
      .select('api_key')
      .eq('provider', 'newsapi')
      .eq('is_active', true)
      .maybeSingle();

    const { data: bingCreds } = await supabase
      .from('api_credentials')
      .select('api_key')
      .eq('service_name', 'bing_news')
      .eq('is_active', true)
      .maybeSingle();

    if (!newsApiCreds?.api_key && !bingCreds?.api_key) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'No news API credentials configured',
          message: 'Please add NewsAPI or Bing News API credentials in admin panel'
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let totalArticles = 0;
    let newArticles = 0;
    const errors: string[] = [];
    const results = [];

    for (const [sportType, query] of Object.entries(SPORT_QUERIES)) {
      try {
        let articles: any[] = [];

        if (newsApiCreds?.api_key) {
          const newsApiUrl = `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&language=en&sortBy=publishedAt&pageSize=10&apiKey=${newsApiCreds.api_key}`;
          const newsApiResponse = await fetch(newsApiUrl);

          if (newsApiResponse.ok) {
            const newsData: NewsAPIResponse = await newsApiResponse.json();
            articles = newsData.articles.map(a => ({
              title: a.title,
              description: a.description,
              url: a.url,
              imageUrl: a.urlToImage,
              sourceName: a.source.name,
              publishedAt: a.publishedAt,
              content: a.content,
              api: 'newsapi'
            }));
          }
        } else if (bingCreds?.api_key) {
          const bingUrl = `https://api.bing.microsoft.com/v7.0/news/search?q=${encodeURIComponent(query)}&count=10&mkt=en-GB&freshness=Day`;
          const bingResponse = await fetch(bingUrl, {
            headers: { 'Ocp-Apim-Subscription-Key': bingCreds.api_key }
          });

          if (bingResponse.ok) {
            const bingData: BingNewsResponse = await bingResponse.json();
            articles = bingData.value.map(a => ({
              title: a.name,
              description: a.description,
              url: a.url,
              imageUrl: a.image?.thumbnail?.contentUrl,
              sourceName: a.provider?.[0]?.name || 'Unknown',
              publishedAt: a.datePublished,
              api: 'bing'
            }));
          }
        }

        for (const article of articles.slice(0, 5)) {
          try {
            const { data: existing } = await supabase
              .from('external_news_sources')
              .select('id')
              .eq('article_url', article.url)
              .maybeSingle();

            if (existing) {
              totalArticles++;
              continue;
            }

            const relevanceScore = calculateRelevance(article, query);

            const { error: insertError } = await supabase
              .from('external_news_sources')
              .insert({
                source_api: article.api,
                source_name: article.sourceName,
                headline: article.title,
                description: article.description,
                content_snippet: article.content?.substring(0, 500),
                article_url: article.url,
                sport_type: sportType,
                relevance_score: relevanceScore,
                published_at: article.publishedAt,
                source_image_url: article.imageUrl,
                used_for_generation: false,
              });

            if (insertError) {
              errors.push(`Failed to insert ${sportType} article: ${insertError.message}`);
            } else {
              newArticles++;
            }

            totalArticles++;
          } catch (articleError) {
            errors.push(`Error processing article: ${articleError}`);
          }
        }

        results.push({
          sport: sportType,
          articles_found: articles.length,
          articles_saved: articles.filter(a => !errors.some(e => e.includes(a.title))).length
        });

        await delay(1000);
      } catch (sportError) {
        errors.push(`Error fetching ${sportType} news: ${sportError}`);
        results.push({
          sport: sportType,
          articles_found: 0,
          articles_saved: 0,
          error: sportError.message
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Fetched sports news from ${Object.keys(SPORT_QUERIES).length} sports`,
        totalArticles,
        newArticles,
        results,
        errors: errors.length > 0 ? errors.slice(0, 5) : undefined
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error('Error fetching news:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});

function calculateRelevance(article: any, query: string): number {
  let score = 50;

  const titleLower = (article.title || '').toLowerCase();
  const descLower = (article.description || '').toLowerCase();

  const keywords = query.toLowerCase().split(' or ').map(k => k.trim());

  keywords.forEach(kw => {
    if (titleLower.includes(kw)) score += 20;
    if (descLower.includes(kw)) score += 10;
  });

  if (article.imageUrl) score += 10;
  if (article.content && article.content.length > 200) score += 10;

  return Math.min(score, 100);
}