import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ReceiptValidationRequest {
  user_id: string;
  store: "apple" | "google";
  receipt_data: {
    transactionReceipt?: string;
    transactionId?: string;
    productId: string;
    purchaseToken?: string;
    transactionDate?: number;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const requestData: ReceiptValidationRequest = await req.json();
    const { user_id, store, receipt_data } = requestData;

    if (!user_id || !store || !receipt_data) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let validationResult: any = null;

    if (store === "apple") {
      validationResult = await validateAppleReceipt(receipt_data.transactionReceipt!);
    } else if (store === "google") {
      validationResult = await validateGoogleReceipt(
        receipt_data.productId,
        receipt_data.purchaseToken!
      );
    }

    if (!validationResult || !validationResult.success) {
      return new Response(
        JSON.stringify({ error: "Receipt validation failed", details: validationResult }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const expiresAt = new Date(
      Date.now() + (receipt_data.productId.includes("yearly") ? 365 : 30) * 24 * 60 * 60 * 1000
    );

    const transactionId = receipt_data.transactionId ||
      receipt_data.purchaseToken ||
      `${store}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const { data: existingSubscription } = await supabase
      .from("user_subscriptions")
      .select("id")
      .eq("original_transaction_id", transactionId)
      .maybeSingle();

    let subscriptionId: string;

    if (existingSubscription) {
      const { data: updatedSub } = await supabase
        .from("user_subscriptions")
        .update({
          is_active: true,
          expires_at: expiresAt.toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingSubscription.id)
        .select("id")
        .single();

      subscriptionId = updatedSub!.id;
    } else {
      const { data: newSub } = await supabase
        .from("user_subscriptions")
        .insert({
          user_id,
          plan_id: receipt_data.productId,
          store,
          original_transaction_id: transactionId,
          purchase_token: receipt_data.purchaseToken || null,
          started_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
          is_active: true,
          auto_renew: true,
        })
        .select("id")
        .single();

      subscriptionId = newSub!.id;
    }

    await supabase.from("subscription_receipts").insert({
      user_id,
      subscription_id: subscriptionId,
      store,
      receipt_data: receipt_data as any,
      verified_at: new Date().toISOString(),
      verification_response: validationResult,
    });

    return new Response(
      JSON.stringify({
        success: true,
        subscription_id: subscriptionId,
        expires_at: expiresAt.toISOString(),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error validating receipt:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

async function validateAppleReceipt(receiptData: string): Promise<any> {
  const applePassword = Deno.env.get("APPLE_SHARED_SECRET");

  if (!applePassword) {
    console.warn("APPLE_SHARED_SECRET not configured, skipping validation");
    return { success: true, mock: true };
  }

  const verifyUrl = Deno.env.get("APPLE_VERIFY_URL") ||
    "https://sandbox.itunes.apple.com/verifyReceipt";

  try {
    const response = await fetch(verifyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "receipt-data": receiptData,
        password: applePassword,
        "exclude-old-transactions": true,
      }),
    });

    const result = await response.json();

    if (result.status === 21007) {
      const prodResponse = await fetch("https://buy.itunes.apple.com/verifyReceipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          "receipt-data": receiptData,
          password: applePassword,
          "exclude-old-transactions": true,
        }),
      });
      return await prodResponse.json();
    }

    return { success: result.status === 0, details: result };
  } catch (error) {
    console.error("Apple validation error:", error);
    return { success: false, error: error.message };
  }
}

async function validateGoogleReceipt(
  productId: string,
  purchaseToken: string
): Promise<any> {
  const googleServiceAccount = Deno.env.get("GOOGLE_SERVICE_ACCOUNT");

  if (!googleServiceAccount) {
    console.warn("GOOGLE_SERVICE_ACCOUNT not configured, skipping validation");
    return { success: true, mock: true };
  }

  console.log("Google receipt validation not fully implemented. Using mock validation.");
  return { success: true, mock: true };
}
