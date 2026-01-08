import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface DataDeletionRequest {
  signed_request?: string;
  user_id?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    // GET requests don't need Supabase (just show the form)
    if (req.method === "GET") {
      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Data Deletion Request - Punt League</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      max-width: 600px;
      margin: 50px auto;
      padding: 20px;
      line-height: 1.6;
    }
    h1 { color: #D4AF37; }
    .form-group { margin-bottom: 20px; }
    label { display: block; margin-bottom: 5px; font-weight: bold; }
    input, textarea { width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 4px; }
    button { background: #D4AF37; color: white; padding: 12px 30px; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; }
    button:hover { background: #B8941F; }
    .info { background: #f5f5f5; padding: 15px; border-left: 4px solid #D4AF37; margin-bottom: 20px; }
  </style>
</head>
<body>
  <h1>Data Deletion Request</h1>

  <div class="info">
    <p><strong>Note:</strong> If you wish to delete your Punt League account and all associated data, you can do so directly in the app:</p>
    <ol>
      <li>Open Punt League app</li>
      <li>Go to Settings > Profile</li>
      <li>Tap "Delete Account"</li>
    </ol>
  </div>

  <p>Alternatively, submit a deletion request below and we'll process it within 30 days:</p>

  <form id="deletionForm">
    <div class="form-group">
      <label for="email">Email Address *</label>
      <input type="email" id="email" name="email" required>
    </div>

    <div class="form-group">
      <label for="reason">Reason for deletion (optional)</label>
      <textarea id="reason" name="reason" rows="4"></textarea>
    </div>

    <button type="submit">Submit Deletion Request</button>
  </form>

  <script>
    document.getElementById('deletionForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value;
      const reason = document.getElementById('reason').value;

      const response = await fetch(window.location.href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, reason })
      });

      if (response.ok) {
        alert('Deletion request submitted successfully. We will process this within 30 days.');
        document.getElementById('deletionForm').reset();
      } else {
        alert('Error submitting request. Please try again or contact support@puntleague.app');
      }
    });
  </script>
</body>
</html>
      `;

      return new Response(html, {
        headers: { ...corsHeaders, "Content-Type": "text/html" },
      });
    }

    if (req.method === "POST") {
      // Initialize Supabase for POST requests only
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const { createClient } = await import("npm:@supabase/supabase-js@2");
      const supabase = createClient(supabaseUrl, supabaseKey);

      const body: DataDeletionRequest = await req.json();

      const { error: logError } = await supabase
        .from("data_deletion_requests")
        .insert({
          request_source: body.signed_request ? "facebook" : "user",
          facebook_user_id: body.user_id,
          request_data: body,
          status: "pending",
          created_at: new Date().toISOString(),
        });

      if (logError) {
        console.error("Error logging deletion request:", logError);
      }

      return new Response(
        JSON.stringify({
          url: `https://puntleague.app/deletion-status?id=${crypto.randomUUID()}`,
          confirmation_code: crypto.randomUUID().substring(0, 8).toUpperCase(),
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response("Method not allowed", { status: 405 });
  } catch (error) {
    console.error("Error in data deletion handler:", error);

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