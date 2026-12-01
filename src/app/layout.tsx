import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang } from "@/lib/i18n";
import { LangToggle } from "@/components/lang-toggle";
import "./globals.css";

const name = process.env.NEXT_PUBLIC_STUDIO_NAME ?? "Studio";

export const metadata: Metadata = {
  title: { default: name, template: `%s · ${name}` },
  description: `Timeplan og klippekort for ${name}.`,
  appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffbfd" },
    { media: "(prefers-color-scheme: dark)", color: "#171216" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(c) ? c : "nb";
  return (
    <html lang={lang}>
      <body className="antialiased">
        <header className="sticky top-0 z-10 border-b border-line bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-1 px-4 py-3">
            <Link href="/" className="mr-auto text-lg font-semibold">{name}</Link>
            <LangToggle lang={lang} />
            {user?.is_admin && <Link href="/admin" className="rounded-lg px-2 py-1 text-sm font-medium text-accent-text hover:bg-surface">Адмін</Link>}
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</main>
      </body>
    </html>
  );
}
