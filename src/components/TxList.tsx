"use client";

import { ArrowDownLeft, ArrowUpRight, Wallet as WalletIcon } from "lucide-react";
import { dateTime, money } from "@/lib/format";
import { Empty } from "./ui";

import { useT } from "@/lib/i18n";
export function TxList({ items }: { items: { id: number; amount: string; description: string; type: string; created_at: string; direction?: string; status?: string }[] }) {
  const { t } = useT();
  if (!items.length) return <Empty icon={<WalletIcon className="h-8 w-8" />} title={t("No transactions yet")} body={t("Top-ups, trip payments and refunds will show here.")} />;
  return (
    <ul className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
      {items.map((tx) => {
        const credit = tx.direction ? tx.direction === "credit" : Number(tx.amount) > 0;
        return (
          <li key={tx.id} className="flex items-center gap-3 px-4 py-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${credit ? "bg-emerald-50 text-emerald-700" : "bg-brand-50 text-brand-700"}`}>{credit ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{t(tx.description) || t(tx.type.replace(/_/g, " "))}</p>
              <p className="text-xs text-muted">{dateTime(tx.created_at)}</p>
            </div>
            <span className={`font-bold tabular-nums ${credit ? "text-emerald-700" : "text-ink"}`}>{money(credit ? Math.abs(Number(tx.amount)) : -Math.abs(Number(tx.amount)), { sign: true })}</span>
          </li>
        );
      })}
    </ul>
  );
}

