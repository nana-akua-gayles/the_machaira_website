
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const { subscriber_id } = await req.json();

    if (!subscriber_id) {
      throw new Error("Subscriber ID is required.");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const brevoApiKey = Deno.env.get("BREVO_API_KEY");

    if (!supabaseUrl || !serviceRoleKey || !brevoApiKey) {
      throw new Error("Required server configuration is missing.");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: subscriber, error: subscriberError } = await supabase
      .from("subscribers")
      .select("id, email, full_name, consent")
      .eq("id", subscriber_id)
      .single();

    if (subscriberError) {
  console.error("Subscriber lookup failed:", {
    message: subscriberError.message,
    code: subscriberError.code,
    details: subscriberError.details,
    hint: subscriberError.hint,
  });

  throw new Error(`Database lookup failed: ${subscriberError.message}`);
}

if (!subscriber) {
  console.error("Subscriber lookup returned no data.");
  throw new Error("Subscriber record was not returned.");
}

    if (!subscriber.consent) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Subscriber has not given email consent.",
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const nameParts = (subscriber.full_name || "").trim().split(/\s+/);

    const attributes: Record<string, string> = {};

    if (nameParts[0]) attributes.FIRSTNAME = nameParts[0];
    if (nameParts.length > 1) {
      attributes.LASTNAME = nameParts.slice(1).join(" ");
    }

    const brevoResponse = await fetch(
      "https://api.brevo.com/v3/contacts",
      {
        method: "POST",
        headers: {
          "api-key": brevoApiKey,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
        email: subscriber.email,
        attributes,
        listIds: [4],
        updateEnabled: true,
        }),
      },
    );

    if (!brevoResponse.ok) {
      const errorDetails = await brevoResponse.text();
      console.error("Brevo API error:", errorDetails);
      throw new Error("Brevo could not process this contact.");
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Subscriber synced to Brevo.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Brevo sync failed:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unexpected error.",
      }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
