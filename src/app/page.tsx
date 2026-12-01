import { createClient } from "@/lib/supabase/server";
import { WeekGrid } from "@/components/week-grid";
import Link from "next/link";
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, messages } from "@/lib/i18n";
import type { WeekSlot } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_WEEKS = 12;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Dates of Monday..Sunday of the week `offset` weeks from the current one (Oslo time). */
function weekDates(offset: number) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Oslo" });
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + offset * 7);
  return { today, dates: Array.from({ length: 7 }, (_, i) => iso(new Date(d.getTime() + i * 86400e3))) };
}

function isoWeek(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - y.getTime()) / 86400e3 + 1) / 7);
}

export default async function Home({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const raw = Number((await searchParams).week ?? 0);
  const offset = Number.isInteger(raw) ? Math.min(MAX_WEEKS, Math.max(0, raw)) : 0;
  const { today, dates } = weekDates(offset);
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
    <div className="-mt-3 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <nav className="flex items-center gap-2 text-sm">
          {offset > 0 && <Link className="rounded-lg border border-line px-2 py-1 hover:bg-surface" href={offset === 1 ? "/" : `/?week=${offset - 1}`}>{t.prevWeek}</Link>}
          <span className="font-medium">{t.week} {isoWeek(dates[0])}</span>
          {offset > 0 && <Link className="text-xs underline" href="/">{t.thisWeek}</Link>}
          {offset < MAX_WEEKS && <Link className="rounded-lg border border-line px-2 py-1 hover:bg-surface" href={`/?week=${offset + 1}`}>{t.nextWeek}</Link>}
        </nav>
      </div>
      <p className="text-sm text-muted">{t.intro}</p>
      <p className="rounded-lg bg-surface px-3 py-1.5 text-sm"><b>{t.friendsBanner(discount)}</b></p>
      <WeekGrid slots={slots} discount={discount} fromHour={fromHour} toHour={toHour} lang={lang} dates={dates} today={today} />
    </div>
  );
}
