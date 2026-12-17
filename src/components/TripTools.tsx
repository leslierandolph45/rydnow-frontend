"use client";

import { Phone, Send, ShieldAlert, Siren } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { timeOnly } from "@/lib/format";
import { useAuth, useLocation, useQuery, useToast } from "./providers";
import { Button, Notice, Sheet, Skeleton } from "./ui";

import { useT } from "@/lib/i18n";
import { tr } from "@/lib/translate";
const QUICK = {
  customer: ["I'm at the pickup point", "Please call me", "I'll be there in 2 minutes", "Where are you now?"],
  rider: ["I've arrived", "I'm on my way", "I can't find you — please call", "Traffic is heavy, 5 more minutes"],
};

export function ChatSheet({ bookingId, open, onClose, as }: { bookingId: string; open: boolean; onClose: () => void; as: "customer" | "rider" }) {
  const { t } = useT();
  const { me } = useAuth();
  const toast = useToast();
  const q = useQuery(() => api.bookings.chat(bookingId), [bookingId], { pollMs: 4000, enabled: open });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [q.data?.length, open]);
  async function send(body: string) {
    if (!body.trim()) return;
    setBusy(true);
    try {
      const m = await api.bookings.send(bookingId, body.trim());
      q.setData([...(q.data ?? []), m]);
      setText("");
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={as === "customer" ? t("Message your rider") : t("Message the customer")}
      footer={
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(text);
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Type a message")} aria-label={t("Message")} className="h-12 flex-1 rounded-2xl bg-surface px-4 outline-none ring-1 ring-line focus:ring-2 focus:ring-brand-600" maxLength={500} />
          <Button type="submit" aria-label={t("Send")} loading={busy} disabled={!text.trim()}>
            <Send className="h-5 w-5" />
          </Button>
        </form>
      }
    >
      <div className="min-h-[240px] space-y-2 pb-2">
        {q.loading ? (
          <Skeleton className="h-24" />
        ) : (q.data ?? []).length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{t("No messages yet. Your number stays private.")}</p>
        ) : (
          q.data!.map((m) => {
            const mine = m.sender === me?.id;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[15px] ${mine ? "rounded-br-md bg-brand-700 text-white" : "rounded-bl-md bg-surface text-ink ring-1 ring-line"}`}>
                  {m.is_hidden ? <i className="opacity-70">{t("Message hidden")}</i> : t(m.body)}
                  <span className={`mt-0.5 block text-right text-[10px] ${mine ? "text-white/70" : "text-muted"}`}>{timeOnly(m.created_at)}</span>
                </div>
              </div>
            );
          })
        )}
        <div ref={end} />
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        {QUICK[as].map((s) => (
          <button key={s} type="button" onClick={() => void send(s)} className="h-10 shrink-0 rounded-full bg-brand-50 px-3 text-sm font-semibold text-brand-800">
            {t(s)}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function useMaskedCall(bookingId: string, as: "customer" | "rider") {
  const { t } = useT();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<{ number: string; provider: string } | null>(null);
  async function call() {
    setBusy(true);
    try {
      const r = await api.bookings.call(bookingId);
      const number = as === "customer" ? r.customer_proxy : r.rider_proxy;
      if (number) {
        setInfo({ number, provider: r.provider });
        window.location.href = `tel:${number}`;
      } else toast("info", t("Call request sent. You'll get a call connecting you shortly — your number stays private."));
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return { call, busy, info };
}

export function SosSheet({ bookingId, open, onClose }: { bookingId: string; open: boolean; onClose: () => void }) {
  const { t } = useT();
  const toast = useToast();
  const { pos } = useLocation();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const contacts = useQuery(() => api.emergency.list(), [], { enabled: open });
  async function raise() {
    setBusy(true);
    try {
      await api.bookings.sos(bookingId, { lat: pos?.lat, lng: pos?.lng, message: "SOS from the Rydnow app" });
      setSent(true);
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title={t("Safety")}>
      <div className="space-y-4 pb-3">
        {sent ? (
          <Notice tone="red" icon={<ShieldAlert className="h-5 w-5" />}>
            <b>{t("Alert sent.")}</b>{" "}{t("Rydnow's safety team has your trip and location")}{contacts.data?.length ? t(" and we're telling your emergency contacts") : ""}{t(". If you are in danger, call 112 now.")}</Notice>
        ) : (
          <p className="text-[15px] text-muted">{t("Pressing SOS alerts the Rydnow safety team with your live trip and location")}{contacts.data?.length ? t(", and notifies {length} emergency contact{v}", { length: contacts.data.length, v: contacts.data.length > 1 ? "s" : "" }) : ""}.</p>
        )}
        {!sent && (
          <Button variant="danger" size="lg" block onClick={() => void raise()} loading={busy}>
            <Siren className="h-5 w-5" />{" "}{t("Send SOS alert")}</Button>
        )}
        <div className="grid grid-cols-3 gap-2">
          {[
            { n: "112", l: "Emergency" },
            { n: "191", l: "Police" },
            { n: "193", l: "Ambulance" },
          ].map((x) => (
            <a key={x.n} href={`tel:${x.n}`} className="flex h-16 flex-col items-center justify-center rounded-2xl bg-red-50 font-bold text-red-700 ring-1 ring-red-100">
              <span className="flex items-center gap-1 text-lg">
                <Phone className="h-4 w-4" /> {x.n}
              </span>
              <span className="text-xs font-semibold">{t(x.l)}</span>
            </a>
          ))}
        </div>
        {contacts.data && contacts.data.length === 0 && (
          <a href="/account/safety" className="block text-center text-sm font-semibold text-brand-700">{t("Add an emergency contact")}</a>
        )}
      </div>
    </Sheet>
  );
}

export async function shareTrip(bookingId: string, toast: (k: "success" | "error" | "info", t: string) => void) {
  try {
    const link = await api.bookings.share(bookingId);
    const url = link.share_url;
    if (navigator.share) {
      await navigator.share({ title: tr("Follow my Rydnow trip"), text: tr("Track my trip live:"), url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      toast("success", tr("Trip link copied. Send it to someone you trust."));
    }
  } catch (e) {
    toast("error", errorMessage(e));
  }
}
