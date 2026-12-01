"use client";

import { useActionState, useState } from "react";
import { requestTime, signUp, type FormState } from "@/app/signup-actions";
import { WEEKDAYS_LONG_NB, WEEKDAYS_SHORT_NB } from "@/lib/format";
import type { WeekSlot } from "@/lib/types";

type Selection = { kind: "group"; slot: WeekSlot } | { kind: "request"; weekday: number; hour: number };

const DAYS = [1, 2, 3, 4, 5, 6, 7];
const hhmm = (t: string) => t.slice(0, 5);
const hourOf = (t: string) => Number(t.slice(0, 2));
const byStart = (a: WeekSlot, b: WeekSlot) => a.start_time.localeCompare(b.start_time);

const errors: Record<string, string> = {
  name: "Skriv inn navnet ditt.",
  phone: "Sjekk telefonnummeret.",
  time: "Sjekk tidspunktet.",
  not_available: "Denne gruppen er ikke tilgjengelig lenger.",
  too_many: "For mange forespørsler. Prøv igjen senere.",
  error: "Noe gikk galt. Prøv igjen.",
};

export function WeekGrid({ slots, discount, fromHour, toHour }: {
  slots: WeekSlot[]; discount: string; fromHour: number; toHour: number;
}) {
  const [sel, setSel] = useState<Selection | null>(null);
  const hours = Array.from({ length: toHour - fromHour + 1 }, (_, i) => fromHour + i);

  const SlotButton = ({ s }: { s: WeekSlot }) => {
    const left = s.capacity - s.members;
    return (
      <button type="button" onClick={() => setSel({ kind: "group", slot: s })}
        className={`w-full rounded-lg p-2 text-left text-sm transition ${left > 0 ? "bg-accent text-[var(--accent-fg)] hover:opacity-90" : "bg-surface hover:bg-line"}`}>
        <div className="font-medium">{hhmm(s.start_time)}–{hhmm(s.end_time)}</div>
        <div>{s.name}</div>
        <div className="text-xs opacity-90">
          {left > 0 ? `${left} av ${s.capacity} ledige` : s.waitlist > 0 ? `Full · ${s.waitlist} på venteliste` : "Full · venteliste"}
        </div>
      </button>
    );
  };

  return (
    <>
      {/* Wide screens: hours down the side, days across the top */}
      <div className="hidden md:grid" style={{ gridTemplateColumns: "3.5rem repeat(7, minmax(0, 1fr))" }}>
        <div />
        {DAYS.map((d) => <div key={d} className="p-2 text-center text-sm font-medium">{WEEKDAYS_SHORT_NB[d]}</div>)}
        {hours.map((h) => (
          <div key={h} className="contents">
            <div className="border-t border-line pr-2 pt-2 text-right text-xs text-muted">{String(h).padStart(2, "0")}:00</div>
            {DAYS.map((d) => {
              const here = slots.filter((s) => s.weekday === d && hourOf(s.start_time) === h).sort(byStart);
              return (
                <div key={d} className="min-h-[4rem] space-y-1 border-l border-t border-line p-1">
                  {here.map((s) => <SlotButton key={s.group_time_id} s={s} />)}
                  {here.length === 0 && (
                    <button type="button" aria-label={`Foreslå ${WEEKDAYS_LONG_NB[d]} kl. ${h}:00`}
                      onClick={() => setSel({ kind: "request", weekday: d, hour: h })}
                      className="h-full min-h-[3.5rem] w-full rounded-lg text-lg text-transparent hover:bg-surface hover:text-muted focus:text-muted">+</button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Phones: one card per day */}
      <div className="space-y-4 md:hidden">
        {DAYS.map((d) => {
          const list = slots.filter((s) => s.weekday === d).sort(byStart);
          return (
            <section key={d} className="card space-y-2">
              <h2 className="font-semibold capitalize">{WEEKDAYS_LONG_NB[d]}</h2>
              {list.map((s) => <SlotButton key={s.group_time_id} s={s} />)}
              {list.length === 0 && <p className="text-sm text-muted">Ingen grupper denne dagen.</p>}
              <button type="button" className="text-sm underline" onClick={() => setSel({ kind: "request", weekday: d, hour: 18 })}>
                Foreslå et tidspunkt
              </button>
            </section>
          );
        })}
      </div>

      {sel && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={() => setSel(null)}>
          <div className="max-h-[92vh] w-full max-w-md overflow-auto rounded-t-2xl bg-bg p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="float-right text-sm text-muted" onClick={() => setSel(null)}>Lukk ✕</button>
            {sel.kind === "group"
              ? <GroupForm slot={sel.slot} discount={discount} onClose={() => setSel(null)} />
              : <RequestForm weekday={sel.weekday} hour={sel.hour} discount={discount} onClose={() => setSel(null)} />}
          </div>
        </div>
      )}
    </>
  );
}

function Fields({ error }: { error?: string }) {
  return (
    <>
      <label className="label">Navn<input className="input" name="name" required autoComplete="name" /></label>
      <label className="label">Telefon<input className="input" name="phone" type="tel" inputMode="tel" required autoComplete="tel" placeholder="912 34 567" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ display: "none" }} />
      {error && <p className="text-sm text-danger">{errors[error] ?? errors.error}</p>}
    </>
  );
}

function FriendsOffer({ discount }: { discount: string }) {
  return (
    <p className="rounded-lg bg-surface p-3 text-sm">
      <b>Ta med venner og få {discount} rabatt på klippekort.</b> Si fra til oss når dere starter.
    </p>
  );
}

function GroupForm({ slot, discount, onClose }: { slot: WeekSlot; discount: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, null);
  const left = slot.capacity - slot.members;
  const full = left <= 0;

  if (state?.ok) {
    return (
      <div className="space-y-3 pt-6">
        <h2 className="text-xl font-semibold">
          {state.status === "waitlist" ? "Du står på venteliste" : state.status === "already" ? "Du er allerede registrert" : "Du er påmeldt!"}
        </h2>
        <p className="text-muted">
          {state.status === "waitlist"
            ? "Vi gir beskjed hvis det blir en ledig plass."
            : state.status === "already"
              ? "Vi har allerede nummeret ditt på denne gruppen."
              : "Vi tar kontakt på telefon for å bekrefte og avtale betaling."}
        </p>
        <FriendsOffer discount={discount} />
        <button type="button" className="btn w-full" onClick={onClose}>Ferdig</button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3 pt-6">
      <input type="hidden" name="groupTimeId" value={slot.group_time_id} />
      <div>
        <h2 className="text-xl font-semibold">{slot.name}</h2>
        <p className="capitalize text-muted">
          {WEEKDAYS_LONG_NB[slot.weekday]} {hhmm(slot.start_time)}–{hhmm(slot.end_time)}{slot.location ? ` · ${slot.location}` : ""}
        </p>
        <p className={full ? "text-danger" : "text-accent"}>
          {full ? "Gruppen er full. Du kan stå på venteliste." : `${left} av ${slot.capacity} plasser ledige`}
        </p>
      </div>
      <Fields error={state?.error} />
      <button className="btn w-full" disabled={pending}>
        {pending ? "Sender…" : full ? "Sett meg på venteliste" : "Meld meg på gruppen"}
      </button>
      <p className="text-xs text-muted">Du blir med på denne tiden hver uke. Vi tar kontakt for å bekrefte.</p>
    </form>
  );
}

function RequestForm({ weekday, hour, discount, onClose }: { weekday: number; hour: number; discount: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestTime, null);

  if (state?.ok) {
    return (
      <div className="space-y-3 pt-6">
        <h2 className="text-xl font-semibold">Takk, vi har mottatt ønsket ditt!</h2>
        <p className="text-muted">Når nok personer ønsker samme tid, oppretter vi en gruppe og tar kontakt.</p>
        <FriendsOffer discount={discount} />
        <button type="button" className="btn w-full" onClick={onClose}>Ferdig</button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3 pt-6">
      <div>
        <h2 className="text-xl font-semibold">Ingen gruppe på dette tidspunktet</h2>
        <p className="text-muted">Send oss et ønske, så oppretter vi en gruppe når nok vil være med.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Dag
          <select className="input" name="weekday" defaultValue={weekday}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => <option key={d} value={d}>{WEEKDAYS_LONG_NB[d]}</option>)}
          </select>
        </label>
        <label className="label">Fra kl.
          <input className="input" type="time" name="start" required defaultValue={`${String(hour).padStart(2, "0")}:00`} />
        </label>
      </div>
      <Fields error={state?.error} />
      <label className="label">Venner du tar med (valgfritt)
        <textarea className="input" name="friends" rows={2} maxLength={300} placeholder="Navn eller telefonnummer" />
      </label>
      <FriendsOffer discount={discount} />
      <button className="btn w-full" disabled={pending}>{pending ? "Sender…" : "Send ønske"}</button>
    </form>
  );
}
