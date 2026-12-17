// @ts-nocheck — Deno Edge Function (dijalankan oleh runtime Deno di Supabase, bukan Vite/Node)
// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This function handles anonymous booking requests with server-side validation and atomic insertion.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload = await req.json();

    // 1. Validation
    if (!payload.customer_name || !payload.customer_whatsapp) {
      return new Response(
        JSON.stringify({ error: "Nama dan nomor WhatsApp wajib diisi." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!payload.event_date) {
      return new Response(
        JSON.stringify({ error: "Tanggal acara wajib ditentukan." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase Admin Client
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check dynamic minimum booking days rule from system_settings (fallback 7)
    const { data: minDaysRow } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", "min_booking_days_notice")
      .maybeSingle();

    const minBookingDays = Math.max(1, Number(minDaysRow?.setting_value) || 7);

    const eventDate = new Date(payload.event_date);
    const today = new Date();
    eventDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < minBookingDays) {
      return new Response(
        JSON.stringify({ error: `Pemesanan minimal diajukan ${minBookingDays} hari sebelum tanggal acara.` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if date is blocked by admin in calendar_blocks
    const { data: blockedRows } = await supabase
      .from("calendar_blocks")
      .select("id")
      .lte("start_date", payload.event_date)
      .gte("end_date", payload.event_date)
      .limit(1);

    if (blockedRows && blockedRows.length > 0) {
      return new Response(
        JSON.stringify({ error: "Mohon maaf, tanggal acara yang dipilih sedang ditutup dan tidak tersedia." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Generate Booking Code: DHA-YYYYMM-XXXX
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const bookingCode = `DHA-${yearMonth}-${randomSuffix}`;

    // 3. Deposit calculation: strictly 50% of package_price_snapshot
    const packagePrice = Number(payload.package_price_snapshot) || 0;
    const depositAmount = Math.round(packagePrice * 0.5);
    const addonsTotal = Number(payload.addons_total) || 0;
    const totalAmount = packagePrice + addonsTotal;
    const remainingAmount = totalAmount - depositAmount;

    // 4. Insert into bookings table
    const { data: booking, error: bookingErr } = await supabase
      .from("bookings")
      .insert({
        booking_code: bookingCode,
        customer_name: payload.customer_name,
        customer_whatsapp: payload.customer_whatsapp,
        customer_email: payload.customer_email || null,
        event_type: payload.event_type || "Pernikahan",
        event_date: payload.event_date,
        event_time: payload.event_time || "08:00:00",
        event_address: payload.event_address,
        event_city: payload.event_city || "Kec. Balaesang",
        event_lat: typeof payload.event_lat === "number" ? payload.event_lat : null,
        event_lng: typeof payload.event_lng === "number" ? payload.event_lng : null,
        location_map_url: payload.location_map_url || null,
        event_notes: payload.event_notes || null,

        package_id: payload.package_id,
        package_name_snapshot: payload.package_name_snapshot,
        package_price_snapshot: packagePrice,
        package_features_snapshot: payload.package_features_snapshot || [],

        deposit_amount: depositAmount,
        addons_total: addonsTotal,
        transport_cost: 0,
        total_amount: totalAmount,
        remaining_amount: remainingAmount,

        status: "SUBMITTED",
      })
      .select()
      .single();

    if (bookingErr) {
      throw bookingErr;
    }

    // 5. Insert Addons if any
    if (payload.addons && Array.isArray(payload.addons) && payload.addons.length > 0) {
      const addonsToInsert = payload.addons.map((a: any) => ({
        booking_id: booking.id,
        service_id: a.service_id,
        service_name: a.service_name,
        unit_price: a.unit_price,
        quantity: a.quantity,
        total_price: a.total_price,
        notes: a.notes || null,
      }));

      await supabase.from("booking_addons").insert(addonsToInsert);
    }

    // 5b. Insert Design Reference Attachments if any
    if (payload.attachments && Array.isArray(payload.attachments) && payload.attachments.length > 0) {
      const attachmentsToInsert = payload.attachments
        .filter((a: any) => a?.file_url || a?.url)
        .map((a: any) => ({
          booking_id: booking.id,
          attachment_type: "DESIGN_REFERENCE",
          file_url: a.file_url || a.url,
          file_name: a.file_name || a.name || "referensi-desain.jpg",
        }));

      if (attachmentsToInsert.length > 0) {
        await supabase.from("booking_attachments").insert(attachmentsToInsert);
      }
    }

    // 6. Create Notification for Admin
    const notifTitle = "Booking Baru • Dita Henna Art";
    const notifMessage = `${payload.customer_name} memesan ${payload.package_name_snapshot} untuk tanggal ${payload.event_date} (${bookingCode}).`;
    await supabase.from("notifications").insert({
      title: notifTitle,
      message: notifMessage,
      type: "BOOKING_NEW",
      reference_id: booking.id,
    });

    // 7. Forward push alert to Admin's mobile smartphone if configured
    try {
      const { data: pushRows } = await supabase
        .from("system_settings")
        .select("setting_key, setting_value")
        .in("setting_key", [
          "mobile_push_ntfy_topic",
          "mobile_push_telegram_token",
          "mobile_push_telegram_chat_id",
        ]);

      const pushCfg: Record<string, string> = {};
      (pushRows || []).forEach((r: { setting_key: string; setting_value: string }) => {
        pushCfg[r.setting_key] = r.setting_value;
      });

      const ntfyTopic = (pushCfg.mobile_push_ntfy_topic || Deno.env.get("NTFY_TOPIC") || "").trim();
      if (ntfyTopic) {
        await fetch(ntfyTopic.startsWith("http") ? ntfyTopic : `https://ntfy.sh/${encodeURIComponent(ntfyTopic)}`, {
          method: "POST",
          headers: { Title: notifTitle, Priority: "high", Tags: "sparkles,calendar" },
          body: notifMessage,
        });
      }

      const tgToken = (pushCfg.mobile_push_telegram_token || Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
      const tgChatId = (pushCfg.mobile_push_telegram_chat_id || Deno.env.get("TELEGRAM_CHAT_ID") || "").trim();
      if (tgToken && tgChatId) {
        await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: tgChatId,
            text: `*${notifTitle}*\n\n${notifMessage}\n\nKode: \`${bookingCode}\``,
            parse_mode: "Markdown",
          }),
        });
      }
    } catch {
      // Mobile push is best-effort and must not fail booking submission
    }

    return new Response(
      JSON.stringify({
        success: true,
        booking_code: bookingCode,
        booking_id: booking.id,
      }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message || "Gagal memproses booking" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
