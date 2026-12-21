// Supabase Edge Function: notify-admin
// Sends real-time background push alerts to the admin's mobile smartphone
// via ntfy.sh and/or Telegram Bot API when new bookings or client questions arrive.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotifyPayload {
  title?: string;
  message?: string;
  type?: string;
  reference_id?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload: NotifyPayload = await req.json();
    const rawMsg = (payload.message || "").replace(/\s+/g, " ").trim();
    const shortMsg = rawMsg.length > 140 ? `${rawMsg.slice(0, 139).trimEnd()}…` : rawMsg;

    let title = "Pemberitahuan • Dita Henna Art";
    let message = shortMsg || "Terdapat pembaruan baru pada layanan Dita Henna Art.";
    let ntfyPriority = "default";
    let ntfyTags = "bell";

    switch (payload.type) {
      case "BOOKING_NEW":
        title = "Booking Baru • Dita Henna Art";
        message = shortMsg || "Terdapat pengajuan jadwal reservasi baru dari klien.";
        ntfyPriority = "high";
        ntfyTags = "sparkles,calendar";
        break;
      case "INQUIRY":
        title = "Pertanyaan Klien • Dita Henna Art";
        message = shortMsg || "Seorang calon klien mengirimkan pertanyaan baru.";
        ntfyPriority = "default";
        ntfyTags = "speech_balloon";
        break;
      case "DP_UPLOADED":
        title = "Pembayaran DP Masuk • Dita Henna Art";
        message = shortMsg || "Bukti pembayaran DP baru telah diunggah dan menunggu verifikasi.";
        ntfyPriority = "high";
        ntfyTags = "credit_card";
        break;
      case "RESCHEDULE":
        title = "Perubahan Jadwal • Dita Henna Art";
        message = shortMsg || "Terdapat pengajuan perubahan jadwal acara dari klien.";
        ntfyPriority = "high";
        ntfyTags = "clock";
        break;
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: settingsRows } = await supabase
      .from("system_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [
        "mobile_push_ntfy_topic",
        "mobile_push_telegram_token",
        "mobile_push_telegram_chat_id",
      ]);

    const config: Record<string, string> = {};
    (settingsRows || []).forEach((row: { setting_key: string; setting_value: string }) => {
      config[row.setting_key] = row.setting_value;
    });

    const deliveries: string[] = [];
    const errors: string[] = [];

    // 1. Push via ntfy.sh mobile app (Android / iOS) using JSON body (supports full Unicode safely)
    const ntfyTopic = (config.mobile_push_ntfy_topic || Deno.env.get("NTFY_TOPIC") || "").trim();
    if (ntfyTopic) {
      const cleanTopic = ntfyTopic.replace(/^https?:\/\/[^/]+\//i, "").replace(/^\/+/, "");
      const ntfyRes = await fetch("https://ntfy.sh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: cleanTopic,
          title,
          message,
          priority: ntfyPriority === "high" ? 4 : 3,
          tags: ntfyTags.split(","),
        }),
      });
      if (ntfyRes.ok) {
        deliveries.push("ntfy");
      } else {
        const errText = await ntfyRes.text().catch(() => "");
        errors.push(`ntfy (${ntfyRes.status}): ${errText || ntfyRes.statusText}`);
      }
    }

    // 2. Push via Telegram Bot mobile app
    const tgToken = (config.mobile_push_telegram_token || Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
    const tgChatId = (config.mobile_push_telegram_chat_id || Deno.env.get("TELEGRAM_CHAT_ID") || "").trim();
    if (tgToken && tgChatId) {
      const text = `*${title}*\n\n${message}${payload.reference_id ? `\n\nRef: \`${payload.reference_id}\`` : ""}`;
      const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tgChatId,
          text,
          parse_mode: "Markdown",
        }),
      });
      if (tgRes.ok) {
        deliveries.push("telegram");
      } else {
        const errText = await tgRes.text().catch(() => "");
        errors.push(`telegram (${tgRes.status}): ${errText || tgRes.statusText}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        deliveries,
        hasNtfyTopic: Boolean(ntfyTopic),
        errors,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error?.message || "Gagal mengirim notifikasi mobile" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
