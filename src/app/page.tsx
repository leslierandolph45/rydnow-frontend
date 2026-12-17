"use client";

import { ArrowRight, Bike, Package, ShieldCheck, Trash2, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";
import { LanguagePicker } from "@/components/LanguagePicker";
import { SocialLinks } from "@/components/SocialLinks";
import { useAuth } from "@/components/providers";
import { useT } from "@/lib/i18n";

function Hero() {
  const { t } = useT();
  // Keep "&" with "delivery" so it never sits alone on a line when the headline wraps.
  const title = t("welcome.title").replace(" &", " &");
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-500 via-brand-700 to-brand-900 px-6 py-8 text-white shadow-[0_24px_48px_-28px_rgba(11,30,91,.95)] lg:px-10 lg:py-14">
      {/* Soft route marks, kept quiet so the headline stays the focus. */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 280" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <g stroke="#ffffff" strokeOpacity=".08" strokeWidth="10" fill="none">
          <path d="M-20 70h440M-20 160h440M80-10v300M220-10v300M330-10v300" />
        </g>
        <path d="M40 230c50-8 58-80 120-86s70 56 122 44 48-82 70-120" fill="none" stroke="#ffc83d" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 14" strokeOpacity=".45" />
        <circle cx="40" cy="230" r="8" fill="#fff" fillOpacity=".55" />
        <g transform="translate(330 28)">
          <path d="M14 0C6.3 0 0 6 0 13.8 0 24.2 14 36 14 36s14-11.8 14-22.2C28 6 21.7 0 14 0z" fill="#ffc83d" fillOpacity=".85" />
          <circle cx="14" cy="14" r="5" fill="#0b1e5b" />
        </g>
      </svg>
      <h1 className="relative text-[2.05rem] font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-[2.55rem] lg:leading-[1.12]">
        <span className="block">{t(title)}</span>
        <span className="text-gold-400">{t("welcome.done")}</span>
      </h1>
      <p className="relative mt-4 max-w-md text-[16px] leading-relaxed text-white/90 lg:mt-5 lg:text-lg">{t("welcome.subtitle")}</p>
    </section>
  );
}

export default function Welcome() {
  const { me, role, loading } = useAuth();
  const { t } = useT();
  const router = useRouter();
  useEffect(() => {
    if (!loading && me && (role === "customer" || role === "rider")) router.replace(role === "rider" ? "/rider" : "/home");
  }, [loading, me, role, router]);

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-8 pt-5 lg:max-w-6xl lg:px-12">
      <header className="flex items-center justify-between">
        <Logo size={38} />
        <LanguagePicker compact />
      </header>
      <div className="mt-6 flex flex-1 flex-col lg:mt-12 lg:flex-row lg:items-start lg:gap-16">
        <div className="lg:flex-1">
          <Hero />
        </div>
        <div className="mt-7 flex flex-1 flex-col lg:mt-2">
          <ul className="grid grid-cols-3 gap-2 text-center text-sm font-semibold">
            {[
              { icon: Bike, label: t("service.okada"), c: "bg-brand-50 text-brand-700" },
              { icon: Package, label: t("service.parcel"), c: "bg-gold-50 text-gold-700" },
              { icon: Trash2, label: t("service.waste"), c: "bg-emerald-50 text-emerald-700" },
            ].map((s) => (
              <li key={s.label} className={`flex flex-col items-center gap-1.5 rounded-2xl py-3 ${s.c}`}>
                <s.icon className="h-6 w-6" />
                {t(s.label)}
              </li>
            ))}
          </ul>
          <div className="mt-auto space-y-3 pt-8">
            <Link href="/login?as=customer" className="flex h-14 items-center justify-between rounded-2xl bg-gold-400 px-5 text-base font-bold text-brand-900 shadow-[0_12px_28px_-14px_rgba(245,176,0,.95)] hover:bg-gold-300">
              {t("welcome.customer")} <ArrowRight className="h-5 w-5" />
            </Link>
            <Link href="/login?as=rider" className="flex h-14 items-center justify-between rounded-2xl bg-brand-700 px-5 text-base font-bold text-white hover:bg-brand-800">
              {t("welcome.rider")} <ArrowRight className="h-5 w-5" />
            </Link>
            <p className="text-center text-sm text-muted">
              <Link href="/login?as=both" className="font-semibold text-brand-700">
                {t("welcome.both")}
              </Link>
            </p>
            <Link href="/login" className="flex h-12 items-center justify-center text-[15px] font-semibold text-brand-700">
              {t("welcome.signin")}
            </Link>
          </div>
          <p className="mt-2 flex items-center justify-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />{" "}{t("Verified riders")}</span>
            <span className="flex items-center gap-1">
              <Wallet className="h-4 w-4 text-gold-600" />{" "}{t("MoMo, card or cash")}</span>
          </p>
          <SocialLinks className="mt-6" />
        </div>
      </div>
    </main>
  );
}
