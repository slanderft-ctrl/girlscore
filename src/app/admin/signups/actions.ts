"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function setSignupStatus(fd: FormData) {
  await requireAdmin();
  const status = str(fd, "status");
  if (!["member", "waitlist", "cancelled"].includes(status)) return;
  const supabase = await createClient();
  const { error } = await supabase.from("signups").update({ status }).eq("id", str(fd, "id"));
  if (error) throw error;
  revalidatePath("/admin/signups");
}

export async function markRequestDone(fd: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("time_requests").update({ done: true }).eq("id", str(fd, "id"));
  if (error) throw error;
  revalidatePath("/admin/signups");
}
