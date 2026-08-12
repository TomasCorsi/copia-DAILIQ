import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const subInput = z.object({
  endpoint: z.string().url(),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
  expirationTime: z.number().nullable().optional(),
  user_agent: z.string().optional().nullable(),
  application_server_key: z.string().optional().nullable(),
});

function hostFor(endpoint: string) {
  try {
    return new URL(endpoint).host;
  } catch {
    return endpoint;
  }
}

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => subInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: saved, error } = await context.supabase
      .from("push_subscriptions")
      .upsert(
        {
          user_id: context.userId,
          endpoint: data.endpoint,
          p256dh: data.p256dh,
          auth_key: data.auth,
          expiration_time: data.expirationTime ? new Date(data.expirationTime).toISOString() : null,
          application_server_key: data.application_server_key ?? null,
        },
        { onConflict: "endpoint" },
      )
      .select("id, endpoint, user_id, created_at, updated_at, expiration_time")
      .single();
    if (error) {
      const detail = [error.message, (error as any).code, (error as any).details, (error as any).hint]
        .filter(Boolean)
        .join(" | ");
      throw new Error(`save_failed: ${detail}`);
    }
    // Re-leemos para confirmar que la fila realmente existe (RLS + cualquier
    // política que pueda haber filtrado el INSERT).
    const { data: verify, error: verifyError } = await context.supabase
      .from("push_subscriptions")
      .select("id, endpoint, user_id, created_at, updated_at, expiration_time")
      .eq("endpoint", data.endpoint)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (verifyError) {
      throw new Error(`verify_failed: ${verifyError.message}`);
    }
    if (!verify) {
      throw new Error("verify_failed: fila no encontrada tras upsert (¿RLS?)");
    }
    return { ok: true, id: saved?.id ?? verify.id, endpoint: verify.endpoint };
  });

export const verifyPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ endpoint: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("push_subscriptions")
      .select("id, endpoint, user_id, created_at, updated_at, expiration_time")
      .eq("endpoint", data.endpoint)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { found: !!row, row: row ?? null };
  });

export const deletePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ endpoint: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listMyPushSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth_key, application_server_key, expiration_time, created_at, updated_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listPushDeliveryLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("push_delivery_log")
      .select("id, direction, source, endpoint, status, status_text, provider_body, error, payload, payload_title, tag, created_at")
      .order("created_at", { ascending: false })
      .limit(25);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { sendWebPush } = await import("./web-push.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const serverVapidKey = process.env.VAPID_PUBLIC_KEY ?? "";
    const payload = {
      title: "🎉 Push de prueba",
      body: "Web Push real enviado desde el backend.",
      url: "/ajustes",
      tag: `push-test-${Date.now()}`,
    };
    const { data: subs, error } = await context.supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth_key, application_server_key")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    if (!subs || subs.length === 0) return { sent: 0, gone: 0, failed: 0, attempts: 0, payload, results: [] };
    let sent = 0, gone = 0, failed = 0;
    const results: Array<{
      host: string;
      ok: boolean;
      status: number;
      gone: boolean;
      statusText?: string;
      text?: string;
      error?: string;
      endpoint: string;
      payload: typeof payload;
    }> = [];
    for (const s of subs) {
      // Skip + delete subscriptions registered with a different VAPID key.
      // Apple/Google would reject the JWT with BadJwtToken otherwise.
      if (
        serverVapidKey &&
        s.application_server_key &&
        s.application_server_key !== serverVapidKey
      ) {
        failed++;
        gone++;
        await context.supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        await supabaseAdmin.from("push_delivery_log").insert({
          user_id: context.userId,
          endpoint: s.endpoint,
          direction: "send",
          source: "test",
          status: 0,
          error: "stale_vapid_key: subscription creada con otra clave VAPID, borrada",
          payload,
          payload_title: payload.title,
          tag: payload.tag,
        });
        results.push({
          host: hostFor(s.endpoint),
          ok: false,
          status: 0,
          gone: true,
          error: "stale_vapid_key: subscription creada con otra clave VAPID, borrada",
          endpoint: s.endpoint,
          payload,
        });
        continue;
      }
      const r = await sendWebPush(
        { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth_key },
        payload,
        { ttl: 3600, urgency: "high" },
      );
      if (r.ok) sent++;
      else failed++;
      if (r.gone) {
        gone++;
        await context.supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
      await supabaseAdmin.from("push_delivery_log").insert({
        user_id: context.userId,
        endpoint: s.endpoint,
        direction: "send",
        source: "test",
        status: r.status,
        status_text: r.statusText ?? null,
        provider_body: r.text ?? null,
        error: r.error ?? null,
        payload,
        payload_title: payload.title,
        tag: payload.tag,
      });
      results.push({
        host: r.endpointHost,
        ok: r.ok,
        status: r.status,
        gone: r.gone,
        statusText: r.statusText,
        text: r.text,
        error: r.error,
        endpoint: s.endpoint,
        payload,
      });
    }
    if (sent > 0) {
      await context.supabase
        .from("profiles")
        .update({ last_push_sent_at: new Date().toISOString() })
        .eq("id", context.userId);
    }
    return { sent, gone, failed, attempts: subs.length, payload, results };
  });