import { createClient } from "@/lib/supabase/server";
import { WeekGrid } from "@/components/week-grid";
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, messages } from "@/lib/i18n";
import type { WeekSlot } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(c) ? c : "nb";
  const t = messages[lang];
  const supabase = await createClient();
  const { data } = await supabase.from("week_slots").select("*");
  const slots = (data ?? []) as WeekSlot[];
  const discount = process.env.NEXT_PUBLIC_FRIEND_DISCOUNT ?? "10 %";
  const endHour = (t: string) => Number(t.slice(0, 2)) + (Number(t.slice(3, 5)) > 0 ? 1 : 0);
  const fromHour = Math.min(8, ...slots.map((s) => Number(s.start_time.slice(0, 2))));
  const toHour = Math.max(20, ...slots.map((s) => endHour(s.end_time)));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="text-muted">{t.intro}</p>
      </div>
      <p className="rounded-lg bg-surface p-3 text-sm">
        <b>{t.friendsBanner(discount)}</b>
      </p>
      <WeekGrid slots={slots} discount={discount} fromHour={fromHour} toHour={toHour} lang={lang} />
    </div>
  );
}
