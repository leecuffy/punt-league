import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const testEmail = "appstore.test@puntleague.app";
    const testPassword = "AppStore2026!";
    const userId = "d93ab93d-ffbf-4b17-83cf-a6efb7bdcaaf";

    // Reset password for existing user
    const { error: resetError } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      { password: testPassword }
    );

    if (resetError) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Failed to reset password: " + resetError.message,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Test account password reset successfully",
        email: testEmail,
        password: testPassword,
        userId: userId,
        note: "Account has 5000 tokens and is ready for testing",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});