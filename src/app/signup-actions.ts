"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { normalisePhone } from "@/lib/format";

export type FormState = {
  ok: boolean;
  status?: "member" | "waitlist" | "already" | "requested";
  error?: "name" | "phone" | "time" | "not_available" | "too_many" | "bad_code" | "error";
  code?: string;
  referred?: boolean;
} | null;

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Joins a group time, or its waiting list when it is full. No account needed. */
export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  if (text(fd, "website")) return { ok: true, status: "member" }; // honeypot: bots fill this in
  const name = text(fd, "name");
  const phone = normalisePhone(text(fd, "phone"));
  if (name.length < 2 || name.length > 80) return { ok: false, error: "name" };
  if (!phone) return { ok: false, error: "phone" };

  const { data, error } = await createAdminClient().rpc("sign_up", {
    p_group_time_id: text(fd, "groupTimeId"),
    p_name: name,
    p_phone: phone,
    p_referral: text(fd, "referral").slice(0, 12) || null,
  });
  if (error) {
    const e = error.message;
    return { ok: false, error: e.includes("not_available") ? "not_available" : e.includes("bad_code") ? "bad_code" : "error" };
  }
  return { ok: true, status: data as "member" | "waitlist" | "already", referred: !!text(fd, "referral") };
}

/** Asks for a time that has no group yet. */
export async function requestTime(_prev: FormState, fd: FormData): Promise<FormState> {
  if (text(fd, "website")) return { ok: true, status: "requested" };
  const name = text(fd, "name");
  const phone = normalisePhone(text(fd, "phone"));
  const weekday = Number(text(fd, "weekday"));
  const start = text(fd, "start");
  if (name.length < 2 || name.length > 80) return { ok: false, error: "name" };
  if (!phone) return { ok: false, error: "phone" };
  if (!(weekday >= 1 && weekday <= 7) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) return { ok: false, error: "time" };

  const db = createAdminClient();
  const since = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await db.from("time_requests").select("id", { count: "exact", head: true })
    .eq("phone", phone).gte("created_at", since);
  if ((count ?? 0) >= 5) return { ok: false, error: "too_many" };

  const { data, error } = await db.from("time_requests").insert({
    weekday, start_time: start, name, phone, friends: text(fd, "friends").slice(0, 300) || null,
  }).select("referral_code").single();
  return error ? { ok: false, error: "error" } : { ok: true, status: "requested", code: data.referral_code as string };
}
