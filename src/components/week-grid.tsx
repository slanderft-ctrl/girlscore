"use client";

import Script from "next/script";
import { useActionState, useState } from "react";
import { requestTime, signUp, type FormState } from "@/app/signup-actions";
import { messages, type Lang, type Messages } from "@/lib/i18n";
import type { WeekSlot } from "@/lib/types";

type Selection = { kind: "group"; slot: WeekSlot } | { kind: "request"; weekday: number; hour: number };

const DAYS = [1, 2, 3, 4, 5, 6, 7];
const dm = (iso: string) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}`;
const hhmm = (t: string) => t.slice(0, 5);
const hourOf = (t: string) => Number(t.slice(0, 2));
const byStart = (a: WeekSlot, b: WeekSlot) => a.start_time.localeCompare(b.start_time);

export function WeekGrid({ slots, discount, fromHour, toHour, lang, dates, today }: {
  slots: WeekSlot[]; discount: string; fromHour: number; toHour: number; lang: Lang;
  /** "YYYY-MM-DD" for Monday..Sunday of the shown week. */
  dates: string[]; today: string;
}) {
  const t = messages[lang];
  const [sel, setSel] = useState<Selection | null>(null);
  const hours = Array.from({ length: toHour - fromHour + 1 }, (_, i) => fromHour + i);

  const SlotButton = ({ s, compact }: { s: WeekSlot; compact?: boolean }) => {
    const left = s.capacity - s.members;
    const tone = left > 0 ? "bg-accent text-[var(--accent-fg)] hover:opacity-90" : "bg-surface hover:bg-line";
    if (compact) {
      // One line, fills the cell; full details in the tooltip and the sign-up window.
      const label = left > 0 ? `${left}/${s.capacity}` : t.full;
      return (
        <button type="button" onClick={() => setSel({ kind: "group", slot: s })}
          title={`${hhmm(s.start_time)}–${hhmm(s.end_time)} ${s.name}: ${left > 0 ? t.spotsLeft(left, s.capacity) : t.fullWaitlist(s.waitlist)}`}
          className={`flex min-h-0 w-full flex-1 items-center gap-1 overflow-hidden whitespace-nowrap rounded-md px-1.5 text-left text-xs leading-none transition ${tone}`}>
          <span className="truncate font-medium">{s.name}</span>
          <span className="ml-auto shrink-0 opacity-90">{label}</span>
        </button>
      );
    }
    return (
      <button type="button" onClick={() => setSel({ kind: "group", slot: s })}
        className={`w-full rounded-lg px-1.5 py-1 text-left text-xs leading-tight transition ${tone}`}>
        <div className="font-medium">{hhmm(s.start_time)}–{hhmm(s.end_time)} · {s.name}</div>
        <div className="opacity-90">{left > 0 ? t.spotsLeft(left, s.capacity) : t.fullWaitlist(s.waitlist)}</div>
      </button>
    );
  };

  return (
    <>
      {/* Wide screens: hours down the side, days across the top */}
      <div className="hidden md:grid" style={{
        gridTemplateColumns: "3.5rem repeat(7, minmax(0, 1fr))",
        gridTemplateRows: `auto repeat(${hours.length}, minmax(0, 1fr))`,
        height: "max(20rem, calc(100dvh - 13.5rem))",
      }}>
        <div />
        {DAYS.map((d) => (
          <div key={d} className={`px-2 pb-1 text-center text-sm font-medium ${dates[d - 1] === today ? "text-accent-text" : ""}`}>
            {t.weekdaysShort[d]}<div className="text-xs font-normal text-muted">{dm(dates[d - 1])}</div>
          </div>
        ))}
        {hours.map((h) => (
          <div key={h} className="contents">
            <div className="border-t border-line pr-2 text-right text-xs leading-none text-muted">{String(h).padStart(2, "0")}:00</div>
            {DAYS.map((d) => {
              const here = slots.filter((s) => s.weekday === d && hourOf(s.start_time) === h).sort(byStart);
              return (
                <div key={d} className="flex min-h-0 flex-col gap-0.5 border-l border-t border-line p-0.5">
                  {here.map((s) => <SlotButton key={s.group_time_id} s={s} compact />)}
                  {here.length === 0 && (
                    <button type="button" aria-label={t.suggestAria(t.weekdaysLong[d], h)}
                      onClick={() => setSel({ kind: "request", weekday: d, hour: h })}
                      className="min-h-0 w-full flex-1 rounded-md text-base leading-none text-transparent hover:bg-surface hover:text-muted focus:text-muted">+</button>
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
              <h2 className={`font-semibold capitalize ${dates[d - 1] === today ? "text-accent-text" : ""}`}>{t.weekdaysLong[d]} <span className="font-normal text-muted">{dm(dates[d - 1])}</span></h2>
              {list.map((s) => <SlotButton key={s.group_time_id} s={s} />)}
              {list.length === 0 && <p className="text-sm text-muted">{t.noGroups}</p>}
              <button type="button" className="text-sm underline" onClick={() => setSel({ kind: "request", weekday: d, hour: 18 })}>
                {t.suggest}
              </button>
            </section>
          );
        })}
      </div>

      {sel && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={() => setSel(null)}>
          <div className="max-h-[92vh] w-full max-w-md overflow-auto rounded-t-2xl bg-bg p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="float-right text-sm text-muted" onClick={() => setSel(null)}>{t.close}</button>
            {sel.kind === "group"
              ? <GroupForm t={t} slot={sel.slot} onClose={() => setSel(null)} />
              : <RequestForm t={t} weekday={sel.weekday} hour={sel.hour} discount={discount} onClose={() => setSel(null)} />}
          </div>
        </div>
      )}
    </>
  );
}

function Fields({ t, error }: { t: Messages; error?: string }) {
  return (
    <>
      <label className="label">{t.name}<input className="input" name="name" required autoComplete="name" /></label>
      <label className="label">{t.phone}<input className="input" name="phone" type="tel" inputMode="tel" required autoComplete="tel" placeholder="912 34 567" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ display: "none" }} />
      {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />
          <div className="cf-turnstile" data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
        </>
      )}
      {error && <p className="text-sm text-danger">{t.errors[error] ?? t.errors.error}</p>}
    </>
  );
}

function FriendsOffer({ t, discount }: { t: Messages; discount: string }) {
  return (
    <p className="rounded-lg bg-surface p-3 text-sm">
      <b>{t.friendsBanner(discount)}</b> {t.friendsHow}
    </p>
  );
}

function GroupForm({ t, slot, onClose }: { t: Messages; slot: WeekSlot; onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, null);
  const left = slot.capacity - slot.members;
  const full = left <= 0;

  if (state?.ok) {
    return (
      <div className="space-y-3 pt-6">
        <h2 className="text-xl font-semibold">
          {state.status === "waitlist" ? t.waitlistTitle : state.status === "already" ? t.alreadyTitle : t.joinedTitle}
        </h2>
        <p className="text-muted">
          {state.status === "waitlist" ? t.waitlistText : state.status === "already" ? t.alreadyText : t.joinedText}
        </p>
        {state.referred && <p className="text-sm">{t.referredOk}</p>}
        <button type="button" className="btn w-full" onClick={onClose}>{t.done}</button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3 pt-6">
      <input type="hidden" name="groupTimeId" value={slot.group_time_id} />
      <div>
        <h2 className="text-xl font-semibold">{slot.name}</h2>
        <p className="capitalize text-muted">
          {t.weekdaysLong[slot.weekday]} {hhmm(slot.start_time)}–{hhmm(slot.end_time)}{slot.location ? ` · ${slot.location}` : ""}
        </p>
        <p className={full ? "text-danger" : "text-accent-text"}>{full ? t.fullHint : t.spotsHint(left, slot.capacity)}</p>
      </div>
      <Fields t={t} error={state?.error} />
      <label className="label">{t.referralLabel}
        <input className="input uppercase" name="referral" maxLength={12} autoComplete="off" />
      </label>
      <button className="btn w-full" disabled={pending}>{pending ? t.sending : full ? t.joinWaitlist : t.join}</button>
      <p className="text-xs text-muted">{t.weeklyNote}</p>
    </form>
  );
}

function RequestForm({ t, weekday, hour, discount, onClose }: { t: Messages; weekday: number; hour: number; discount: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestTime, null);

  if (state?.ok) {
    return (
      <div className="space-y-3 pt-6">
        <h2 className="text-xl font-semibold">{t.thanksTitle}</h2>
        <p className="text-muted">{t.thanksText}</p>
        {state.code && (
          <div className="rounded-lg bg-surface p-3 text-sm">
            <p>{t.codeIntro}</p>
            <p className="my-2 text-center font-mono text-3xl font-semibold tracking-widest">{state.code}</p>
            <p>{t.codeOutro(discount)}</p>
          </div>
        )}
        <button type="button" className="btn w-full" onClick={onClose}>{t.done}</button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3 pt-6">
      <div>
        <h2 className="text-xl font-semibold">{t.noSlotTitle}</h2>
        <p className="text-muted">{t.noSlotText}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">{t.day}
          <select className="input capitalize" name="weekday" defaultValue={weekday}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => <option key={d} value={d}>{t.weekdaysLong[d]}</option>)}
          </select>
        </label>
        <label className="label">{t.from}
          <input className="input" type="time" name="start" required defaultValue={`${String(hour).padStart(2, "0")}:00`} />
        </label>
      </div>
      <Fields t={t} error={state?.error} />
      <label className="label">{t.friendsLabel}
        <textarea className="input" name="friends" rows={2} maxLength={300} placeholder={t.friendsPlaceholder} />
      </label>
      <FriendsOffer t={t} discount={discount} />
      <button className="btn w-full" disabled={pending}>{pending ? t.sending : t.sendWish}</button>
    </form>
  );
}
