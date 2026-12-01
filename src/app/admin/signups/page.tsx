import { createClient } from "@/lib/supabase/server";
import { WEEKDAYS_LONG_NB } from "@/lib/format";
import { markRequestDone, setSignupStatus } from "./actions";

type Signup = { referral_code: string | null; id: string; group_time_id: string; name: string; phone: string; status: string; created_at: string };
type GT = { id: string; weekday: number; start_time: string; groups: { name: string; capacity: number } | null };
type Req = { referral_code: string; id: string; weekday: number; start_time: string; name: string; phone: string; friends: string | null; created_at: string };

export default async function SignupsPage() {
  const supabase = await createClient();
  const [{ data: times }, { data: signups }, { data: reqs }] = await Promise.all([
    supabase.from("group_times").select("id, weekday, start_time, groups(name, capacity)").order("weekday").order("start_time"),
    supabase.from("signups").select("*").neq("status", "cancelled").order("created_at"),
    supabase.from("time_requests").select("*").eq("done", false).order("created_at"),
  ]);
  const gts = (times ?? []) as unknown as GT[];
  const all = (signups ?? []) as Signup[];
  const requests = (reqs ?? []) as Req[];

  const btn = (id: string, status: string, label: string) => (
    <form action={setSignupStatus} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className="btn-ghost text-xs">{label}</button>
    </form>
  );

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Заявки</h1>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Запити на новий час ({requests.length})</h2>
        {requests.length === 0 && <p className="text-sm text-muted">Немає.</p>}
        {requests.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium">{WEEKDAYS_LONG_NB[r.weekday]} {r.start_time.slice(0, 5)}</div>
              <div>{r.name} · <a className="underline" href={`tel:+${r.phone}`}>+{r.phone}</a></div>
              {r.friends && <div className="text-muted">Друзі: {r.friends}</div>}
              <div className="text-muted">
                Код: <b>{r.referral_code}</b> · записались з кодом: {all.filter((s) => s.referral_code === r.referral_code).length}
                {all.filter((s) => s.referral_code === r.referral_code).length > 0 && " → знижка 10 % на наступний місяць або klippekort"}
              </div>
            </div>
            <form action={markRequestDone}>
              <input type="hidden" name="id" value={r.id} />
              <button className="btn-ghost">Готово</button>
            </form>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Групи</h2>
        {gts.map((g) => {
          const rows = all.filter((s) => s.group_time_id === g.id);
          const members = rows.filter((s) => s.status === "member");
          const wait = rows.filter((s) => s.status === "waitlist");
          if (rows.length === 0) return null;
          return (
            <div key={g.id} className="card space-y-2">
              <div className="font-medium">
                {g.groups?.name} · {WEEKDAYS_LONG_NB[g.weekday]} {g.start_time.slice(0, 5)}
                <span className="ml-2 text-sm text-muted">{members.length} / {g.groups?.capacity}</span>
              </div>
              {[...members, ...wait].map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {s.status === "waitlist" && <b className="mr-1">черга</b>}
                    {s.name} · <a className="underline" href={`tel:+${s.phone}`}>+{s.phone}</a>
                    {s.referral_code && <span className="ml-1 text-muted">(код {s.referral_code})</span>}
                  </span>
                  <span className="flex gap-1">
                    {s.status === "waitlist" && btn(s.id, "member", "У групу")}
                    {btn(s.id, "cancelled", "Прибрати")}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </section>
    </div>
  );
}
