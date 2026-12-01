"use client";

import { useRouter } from "next/navigation";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";

export function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const set = (l: Lang) => {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className="flex rounded-lg border border-line text-sm" role="group" aria-label="Language">
      {(["nb", "en"] as const).map((l) => (
        <button key={l} type="button" onClick={() => set(l)} aria-pressed={lang === l}
          className={`px-2 py-1 uppercase ${lang === l ? "bg-accent text-[var(--accent-fg)]" : "hover:bg-surface"} ${l === "nb" ? "rounded-l-lg" : "rounded-r-lg"}`}>
          {l === "nb" ? "NO" : "EN"}
        </button>
      ))}
    </div>
  );
}
