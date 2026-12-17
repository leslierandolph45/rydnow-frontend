"use client";

import { Home, MapPin, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { PlacePicker } from "@/components/PlacePicker";
import { useAction, useConfirm, useQuery } from "@/components/providers";
import { Button, Empty, ErrorState, Field, Input, ListSkeleton, Notice, Sheet, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import type { Point } from "@/lib/types";

import { useT } from "@/lib/i18n";
export default function Places() {
  const { t } = useT();
  const q = useQuery(() => api.places.list(), []);
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<Point | null>(null);
  const [name, setName] = useState("");
  const [isHome, setIsHome] = useState(false);

  async function save() {
    if (!point) return;
    const r = await run("save", () => api.places.create({ name: name.trim() || "Saved place", address: point.address, landmark: point.landmark ?? "", directions: point.directions ?? "", ghana_post_gps: point.ghana_post_gps ?? "", lat: point.lat!, lng: point.lng!, is_default: isHome }), t("Place saved"));
    if (r) {
      setPoint(null);
      setName("");
      setIsHome(false);
      q.reload();
    }
  }
  return (
    <div>
      <TopBar title={t("Saved places")} back="/account" action={<Button size="sm" onClick={() => setPicking(true)}><Plus className="h-4 w-4" />{" "}{t("Add")}</Button>} />
      {q.loading ? (
        <ListSkeleton />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon={<MapPin className="h-8 w-8" />} title={t("No saved places")} body={t("Save home, work or the shop so booking takes one tap.")} action={<Button onClick={() => setPicking(true)}>{t("Add a place")}</Button>} />
      ) : (
        <ul className="space-y-2">
          {q.data.map((p) => (
            <li key={p.id} className="card flex items-center gap-3 p-3.5">
              {p.is_default ? <Home className="h-5 w-5 text-brand-700" /> : <Star className="h-5 w-5 text-gold-500" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.name}</p>
                <p className="truncate text-xs text-muted">
                  {p.address}
                  {p.ghana_post_gps ? ` · ${p.ghana_post_gps}` : ""}
                </p>
              </div>
              <button
                aria-label={t("Delete {name}", { name: p.name })}
                onClick={async () => {
                  const r = await confirm({ title: t("Delete {name}?", { name: p.name }), confirmLabel: t("Delete"), danger: true });
                  if (r.ok && (await run(`rm${p.id}`, () => api.places.remove(p.id), t("Place deleted"))) !== null) q.reload();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <PlacePicker open={picking} onClose={() => setPicking(false)} title={t("Add a place")} initial={null} onPick={(p) => (setPoint(p), setPicking(false))} />
      <Sheet open={!!point} onClose={() => setPoint(null)} title={t("Name this place")} footer={<Button block size="lg" onClick={() => void save()} loading={busy === "save"}>{t("Save place")}</Button>}>
        <div className="space-y-3 pb-2">
          <Notice>{point?.address}</Notice>
          <Field label={t("Name")} htmlFor="pn">
            <Input id="pn" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Home, Work, Mum's house…")} />
          </Field>
          <label className="flex h-12 items-center gap-3 font-semibold">
            <input type="checkbox" checked={isHome} onChange={(e) => setIsHome(e.target.checked)} className="h-5 w-5 accent-brand-700" />{" "}{t("This is my home")}</label>
        </div>
      </Sheet>
    </div>
  );
}
