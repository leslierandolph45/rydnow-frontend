import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";

export const PRIVACY_EMAIL = "support@rydnow.app";

/** Public legal page shell: no login, no app shell, mobile friendly, Rydnow brand colours. */
export function LegalPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro?: ReactNode;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-surface">
      <header className="bg-brand-800 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="Rydnow home">
            <Logo size={32} light />
          </Link>
          <nav aria-label="Legal" className="flex gap-4 text-sm font-semibold">
            <Link href="/privacy-policy" className="text-white/90 hover:text-gold-300">
              Privacy
            </Link>
            <Link href="/terms" className="text-white/90 hover:text-gold-300">
              Terms
            </Link>
            <Link href="/delete-account" className="text-white/90 hover:text-gold-300">
              Delete account
            </Link>
          </nav>
        </div>
        <div className="h-1.5 bg-gold-400" />
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        <article className="card px-5 py-7 sm:px-9 sm:py-10">
          <h1 className="text-[28px] font-extrabold leading-tight text-brand-900 sm:text-4xl">{title}</h1>
          {updated && <p className="mt-2 text-sm font-semibold text-gold-700">Last updated: {updated}</p>}
          {intro && <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink">{intro}</div>}
          <div className="legal-body mt-6 space-y-7 text-[15px] leading-relaxed text-ink">{children}</div>
        </article>
        <footer className="mt-6 px-2 text-center text-xs text-muted">
          <p>Rydnow is run by S&amp;L Tech.</p>
          <p className="mt-1">
            <a className="font-semibold text-brand-700 underline" href={`mailto:${PRIVACY_EMAIL}`}>
              {PRIVACY_EMAIL}
            </a>
          </p>
        </footer>
      </main>
    </div>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="border-l-4 border-gold-400 pl-3 text-xl font-bold text-brand-800">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-brand-500">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

export function MailLink({ subject }: { subject?: string }) {
  const href = subject ? `mailto:${PRIVACY_EMAIL}?subject=${encodeURIComponent(subject)}` : `mailto:${PRIVACY_EMAIL}`;
  return (
    <a className="font-semibold text-brand-700 underline" href={href}>
      {PRIVACY_EMAIL}
    </a>
  );
}
