"use client";

import { BadgePercent, Bookmark, BookmarkCheck, Calendar, Gift, Tag, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, Empty, ErrorState, Input, Section, Skeleton, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { dateOnly, money, service } from "@/lib/format";
import type { Promo } from "@/lib/types";

function PromoCard({ p, onSave, saving }: { p: Promo; onSave: () => void; saving: boolean }) {
  const toast = useToast();
  return (
    <Card className={`space-y-3 ${p.is_saved ? "ring-2 ring-emerald-300" : ""}`} data-testid={`promo-${p.code}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-50 text-gold-600 ring-1 ring-gold-200">
          <BadgePercent className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-extrabold leading-tight text-brand-900">{p.discount_label}</p>
          <p className="font-semibold">{p.name || "Rydnow offer"}</p>
          {p.description && <p className="text-sm text-muted">{p.description}</p>}
        </div>
        {p.is_private && <Badge tone="blue">Just for you</Badge>}
      </div>
      <div className="flex flex-wrap gap-2 text-xs text-muted">
        {p.services.length > 0 && <span className="rounded-full bg-surface px-2 py-1">{p.services.map((s) => service(s as never).short).join(", ")} only</span>}
        {Number(p.minimum_order_value) > 0 && <span className="rounded-full bg-surface px-2 py-1">Min. trip {money(p.minimum_order_value)}</span>}
        {p.maximum_discount && <span className="rounded-full bg-surface px-2 py-1">Up to {money(p.maximum_discount)} off</span>}
        {p.schedule !== "every day" && <span className="rounded-full bg-surface px-2 py-1">{p.schedule}</span>}
        {p.first_time_customers_only && <span className="rounded-full bg-surface px-2 py-1">First trip only</span>}
        {p.valid_until && (
          <span className="flex items-center gap-1 rounded-full bg-surface px-2 py-1">
            <Calendar className="h-3 w-3" /> Until {dateOnly(p.valid_until)}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => void navigator.clipboard?.writeText(p.code).then(() => toast("success", "Code copied")).catch(() => {})} className="flex h-11 flex-1 items-center justify-center rounded-xl border-2 border-dashed border-gold-400 font-mono text-lg font-extrabold tracking-widest text-brand-900" aria-label={`Copy code ${p.code}`}>
          {p.code}
        </button>
        {p.is_saved ? (
          <span className="flex h-11 items-center gap-1 rounded-xl bg-emerald-50 px-3 text-sm font-bold text-emerald-700">
            <BookmarkCheck className="h-4 w-4" /> Saved
          </span>
        ) : (
          <Button size="sm" variant="secondary" onClick={onSave} loading={saving} className="h-11">
            <Bookmark className="h-4 w-4" /> Save
          </Button>
        )}
        <Link href={`/book?service=${p.services[0] === "parcel" ? "parcel" : p.services[0] === "waste-bin" ? "waste-bin" : "okada"}&promo=${encodeURIComponent(p.code)}`} className="flex h-11 items-center rounded-xl bg-brand-700 px-4 text-sm font-bold text-white">
          Use
        </Link>
      </div>
    </Card>
  );
}

export default function Promotions() {
  const q = useQuery(() => api.promos.list(), []);
  const refs = useQuery(() => api.referrals.mine(), []);
  const { busy, run } = useAction();
  const [code, setCode] = useState("");
  const d = q.data;

  async function save(c: string) {
    const r = await run(`save-${c}`, () => api.promos.save(c.trim()), `${c.trim().toUpperCase()} saved — it applies to your next booking`);
    if (r) {
      setCode("");
      q.reload();
    }
  }

  return (
    <div className="pb-6">
      <TopBar title="Promotions" back="/account" />
      <Card className="space-y-3">
        <p className="flex items-center gap-2 font-bold">
          <Tag className="h-5 w-5 text-gold-600" /> Add a promo code
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) void save(code);
          }}
        >
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. RYDE15" aria-label="Promo code" className="font-semibold uppercase" />
          <Button type="submit" disabled={!code.trim()} loading={busy === `save-${code}`} data-testid="save-promo">
            Save
          </Button>
        </form>
        <p className="text-xs text-muted">We check the code now and apply it automatically when you price your next trip. You&apos;ll see the discount as its own line before you confirm.</p>
      </Card>

      {d?.saved_code && (
        <Card className="mt-3 flex items-center gap-3 ring-2 ring-emerald-200" data-testid="saved-promo">
          <BookmarkCheck className="h-6 w-6 text-emerald-600" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{d.saved_code} saved for your next booking</p>
            <p className="text-sm text-muted">{d.saved ? d.saved.discount_label : "This code isn't active right now."}</p>
          </div>
          <button type="button" aria-label="Remove saved code" onClick={() => void run("clear", () => api.promos.clear(), "Saved code removed").then(() => q.reload())} className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-red-600">
            <X className="h-5 w-5" />
          </button>
        </Card>
      )}

      <Section title="Offers for you" className="mt-5">
        {q.loading ? (
          <div className="space-y-3">
            <Skeleton className="h-40 rounded-3xl" />
            <Skeleton className="h-40 rounded-3xl" />
          </div>
        ) : q.error || !d ? (
          <ErrorState message={q.error || "Couldn't load promotions."} onRetry={q.reload} />
        ) : d.results.length === 0 ? (
          <Empty icon={<BadgePercent className="h-8 w-8" />} title="No offers right now" body="New deals show up here. You can still add a code you were given above." />
        ) : (
          <div className="space-y-3">
            {d.results.map((p) => (
              <PromoCard key={p.code} p={p} onSave={() => void save(p.code)} saving={busy === `save-${p.code}`} />
            ))}
          </div>
        )}
      </Section>

      <Link href="/account/referrals" className="mt-5 flex items-center gap-3 rounded-3xl bg-gradient-to-r from-gold-300 to-gold-400 p-4 text-brand-900">
        <Gift className="h-7 w-7" />
        <span className="flex-1 font-extrabold">Invite friends{refs.data && Number(refs.data.referrer_bonus) > 0 ? `, get ${money(refs.data.referrer_bonus)}` : ""}</span>
      </Link>
    </div>
  );
}
