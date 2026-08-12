import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const INVITE_TTL_DAYS = 7;

function randomToken() {
  // 6-char human-friendly code (no ambiguous chars: 0/O, 1/I/L)
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export const createCoupleInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // No crear si ya hay pareja
    const { data: existing } = await context.supabase
      .from("couples")
      .select("id")
      .or(`user_a.eq.${context.userId},user_b.eq.${context.userId}`)
      .maybeSingle();
    if (existing) throw new Error("Ya estás vinculado a una pareja");

    const token = randomToken();
    const expires_at = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 3600 * 1000).toISOString();
    const { data, error } = await context.supabase
      .from("couple_invitations")
      .insert({ inviter_id: context.userId, token, expires_at })
      .select("id, token, expires_at, created_at")
      .single();
    if (error) throw new Error(error.message);
    return data;
  });

export const listMyInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("couple_invitations")
      .select("id, token, expires_at, created_at, accepted_by, accepted_at")
      .eq("inviter_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const revokeInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("couple_invitations")
      .delete()
      .eq("id", data.id)
      .eq("inviter_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const acceptCoupleInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ token: z.string().min(6) }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: row, error } = await context.supabase.rpc("accept_couple_invitation", { _token: data.token });
    if (error) throw new Error(error.message);
    return row;
  });

export const getMyCouple = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: couple } = await context.supabase
      .from("couples")
      .select("id, user_a, user_b, connected_at")
      .or(`user_a.eq.${context.userId},user_b.eq.${context.userId}`)
      .maybeSingle();
    const { data: me } = await context.supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .eq("id", context.userId)
      .maybeSingle();
    if (!couple) return { couple: null, me, partner: null, settings: { share_calendar: false, share_finance: false, share_goals: false } };
    const partnerId = couple.user_a === context.userId ? couple.user_b : couple.user_a;
    const { data: partner } = await context.supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .eq("id", partnerId)
      .maybeSingle();
    const { data: settings } = await context.supabase
      .from("couple_share_settings")
      .select("share_calendar, share_finance, share_goals")
      .eq("user_id", context.userId)
      .maybeSingle();
    return {
      couple,
      me,
      partner,
      settings: settings ?? { share_calendar: false, share_finance: false, share_goals: false },
    };
  });

export const updateShareSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      share_calendar: z.boolean().optional(),
      share_finance: z.boolean().optional(),
      share_goals: z.boolean().optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("couple_share_settings")
      .upsert({ user_id: context.userId, ...data }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const disconnectCouple = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Borra el row del couples
    const { error } = await context.supabase
      .from("couples")
      .delete()
      .or(`user_a.eq.${context.userId},user_b.eq.${context.userId}`);
    if (error) throw new Error(error.message);
    // Reset de items compartidos por privacidad
    await Promise.all([
      context.supabase.from("events").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("goals").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("finance_transactions").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("finance_recurring").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("finance_cards").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("finance_debts").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("finance_savings_goals").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
      context.supabase.from("finance_budgets").update({ shared_with_partner: false }).eq("created_by", context.userId).eq("shared_with_partner", true),
    ]);
    return { ok: true };
  });