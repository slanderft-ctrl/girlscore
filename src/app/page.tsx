import { createClient } from "@/lib/supabase/server";
import { WeekGrid } from "@/components/week-grid";
import type { WeekSlot } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home() {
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
        <h1 className="text-2xl font-semibold">Timeplan</h1>
        <p className="text-muted">
          Trykk på en gruppe for å melde deg på. Passer ingen tid, trykk på et tomt felt og send oss et ønske.
        </p>
      </div>
      <p className="rounded-lg bg-surface p-3 text-sm">
        <b>Ta med venner og få {discount} rabatt på klippekort.</b>
      </p>
      <WeekGrid slots={slots} discount={discount} fromHour={fromHour} toHour={toHour} />
    </div>
  );
}
