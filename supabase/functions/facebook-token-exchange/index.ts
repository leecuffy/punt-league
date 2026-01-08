import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface TokenExchangeRequest {
  short_lived_token: string;
  app_id: string;
  app_secret: string;
}

interface PageTokenRequest {
  long_lived_token: string;
}

interface TokenValidationRequest {
  access_token: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "exchange";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (action === "exchange") {
      const body: TokenExchangeRequest = await req.json();
      const { short_lived_token, app_id, app_secret } = body;

      if (!short_lived_token || !app_id || !app_secret) {
        return new Response(
          JSON.stringify({ error: "Missing required parameters" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const exchangeUrl = `https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${app_id}&client_secret=${app_secret}&fb_exchange_token=${short_lived_token}`;

      const response = await fetch(exchangeUrl);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Token exchange failed");
      }

      return new Response(
        JSON.stringify({
          access_token: data.access_token,
          token_type: data.token_type,
          expires_in: data.expires_in || 5184000,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (action === "pages") {
      const body: PageTokenRequest = await req.json();
      const { long_lived_token } = body;

      if (!long_lived_token) {
        return new Response(
          JSON.stringify({ error: "Missing long_lived_token" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const pagesUrl = `https://graph.facebook.com/v21.0/me/accounts?access_token=${long_lived_token}`;

      const response = await fetch(pagesUrl);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Failed to fetch pages");
      }

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "validate") {
      const body: TokenValidationRequest = await req.json();
      const { access_token } = body;

      if (!access_token) {
        return new Response(
          JSON.stringify({ error: "Missing access_token" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const debugUrl = `https://graph.facebook.com/v21.0/debug_token?input_token=${access_token}&access_token=${access_token}`;

      const response = await fetch(debugUrl);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Token validation failed");
      }

      const tokenData = data.data;
      const isValid = tokenData.is_valid;
      const expiresAt = tokenData.expires_at;
      const issuedAt = tokenData.issued_at;
      const scopes = tokenData.scopes || [];

      await supabase.from("facebook_token_validations").insert({
        is_valid: isValid,
        expires_at: expiresAt ? new Date(expiresAt * 1000).toISOString() : null,
        issued_at: issuedAt ? new Date(issuedAt * 1000).toISOString() : null,
        scopes: scopes,
        validation_data: tokenData,
        checked_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({
          is_valid: isValid,
          expires_at: expiresAt,
          expires_in_days: expiresAt
            ? Math.floor((expiresAt * 1000 - Date.now()) / (1000 * 60 * 60 * 24))
            : null,
          scopes: scopes,
          app_id: tokenData.app_id,
          user_id: tokenData.user_id,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (action === "update") {
      const body = await req.json();
      const { platform, access_token, page_id, page_name, expires_at } = body;

      const { data: existing, error: fetchError } = await supabase
        .from("social_media_credentials")
        .select("id")
        .eq("platform", platform || "facebook")
        .maybeSingle();

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      if (existing) {
        const { error: updateError } = await supabase
          .from("social_media_credentials")
          .update({
            access_token,
            page_id,
            platform_username: page_name,
            token_expires_at: expires_at,
            token_last_validated: new Date().toISOString(),
            token_type: expires_at ? 'user_token' : 'page_token',
            verification_status: "verified",
            is_active: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);

        if (updateError) {
          throw new Error(updateError.message);
        }

        return new Response(
          JSON.stringify({ success: true, action: "updated", id: existing.id }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        const { data: newCred, error: insertError } = await supabase
          .from("social_media_credentials")
          .insert({
            platform: platform || "facebook",
            access_token,
            page_id,
            platform_username: page_name,
            token_expires_at: expires_at,
            token_last_validated: new Date().toISOString(),
            token_type: expires_at ? 'user_token' : 'page_token',
            verification_status: "verified",
            is_active: true,
          })
          .select()
          .single();

        if (insertError) {
          throw new Error(insertError.message);
        }

        return new Response(
          JSON.stringify({ success: true, action: "created", id: newCred.id }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    return new Response(
      JSON.stringify({ error: "Invalid action. Use: exchange, pages, validate, or update" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in token exchange:", error);

    return new Response(
      JSON.stringify({
        error: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});