import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("Starting chat message cleanup...");

    // Call the cleanup function that marks messages as deleted
    const { data: cleanupResult, error: cleanupError } = await supabase
      .rpc("cleanup_old_chat_messages");

    if (cleanupError) {
      console.error("Cleanup error:", cleanupError);
      throw cleanupError;
    }

    const deletedCount = cleanupResult || 0;
    console.log(`Marked ${deletedCount} messages as deleted (7+ days old)`);

    // Now hard delete messages that have been soft-deleted for 30+ days
    const { data: hardDeleteData, error: hardDeleteError } = await supabase
      .from("chat_messages")
      .delete()
      .lt("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
      .eq("is_deleted", true)
      .select("id");

    if (hardDeleteError) {
      console.error("Hard delete error:", hardDeleteError);
    } else {
      const hardDeletedCount = hardDeleteData?.length || 0;
      console.log(`Hard deleted ${hardDeletedCount} messages (30+ days old)`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        soft_deleted: deletedCount,
        hard_deleted: hardDeleteData?.length || 0,
        message: `Cleanup complete: ${deletedCount} messages marked as deleted, ${hardDeleteData?.length || 0} permanently removed`,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error in cleanup function:", error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});