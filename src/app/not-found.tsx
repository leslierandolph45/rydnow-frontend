"use client";

import { MapPinOff } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";

import { useT } from "@/lib/i18n";
export default function NotFound() {
  const { t } = useT();
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Logo size={34} />
      <span className="mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-gold-50 text-gold-600">
        <MapPinOff className="h-9 w-9" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold text-brand-900">{t("We can't find that page")}</h1>
      <p className="mt-2 text-muted">{t("The link may be old or typed wrongly.")}</p>
      <Link href="/" className="mt-8 flex h-12 items-center rounded-2xl bg-brand-700 px-6 font-semibold text-white">{t("Go to Rydnow")}</Link>
    </main>
  );
}
