"use client";

import { Building2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PlaceField } from "@/components/PlacePicker";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Button, Empty, ErrorState, Field, Input, ListSkeleton, Sheet, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import type { Point } from "@/lib/types";

import { useT } from "@/lib/i18n";
export default function WasteSites() {
  const { t } = useT();
  const q = useQuery(() => api.waste.sites(), []);
  const { busy, run } = useAction();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [place, setPlace] = useState<Point | null>(null);
  const [city, setCity] = useState("");
  const [multi, setMulti] = useState(false);
  const [unitFor, setUnitFor] = useState<number | null>(null);
  const [unit, setUnit] = useState({ label: "", contact_name: "", contact_phone: "" });

  async function create() {
    if (!name.trim() || !place) return toast("error", t("Add a name and the location."));
    const r = await run("create", () => api.waste.createSite({ name: name.trim(), address_line: place.address, city: city.trim(), landmark: place.landmark ?? "", digital_address: place.ghana_post_gps ?? "", latitude: place.lat?.toFixed(6), longitude: place.lng?.toFixed(6), is_multi_unit: multi }), t("Site added"));
    if (r) {
      setOpen(false);
      setName("");
      setPlace(null);
      q.reload();
    }
  }
  async function addUnit() {
    if (!unitFor || !unit.label.trim()) return;
    const r = await run("unit", () => api.waste.addUnit(unitFor, unit), t("Unit added"));
    if (r) {
      setUnitFor(null);
      setUnit({ label: "", contact_name: "", contact_phone: "" });
      q.reload();
    }
  }
  return (
    <div>
      <TopBar title={t("Waste sites")} back="/account" action={<Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{" "}{t("Add")}</Button>} />
      {q.loading ? (
        <ListSkeleton />
      ) : q.error ? (
        <ErrorState message={t(q.error)} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon={<Trash2 className="h-8 w-8" />} title={t("No waste sites")} body={t("Add your house, compound or flats so collectors know exactly where to go.")} action={<Button onClick={() => setOpen(true)}>{t("Add a site")}</Button>} />
      ) : (
        <ul className="space-y-3">
          {q.data.map((s) => (
            <li key={s.id} className="card p-4">
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-6 w-6 text-emerald-700" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.name}</p>
                  <p className="truncate text-sm text-muted">
                    {s.address_line}
                    {s.city ? `, ${s.city}` : ""}
                    {s.digital_address ? ` · ${s.digital_address}` : ""}
                  </p>
                </div>
              </div>
              {s.is_multi_unit && (
                <div className="mt-3">
                  <p className="text-xs font-semibold uppercase text-muted">{t("{length} units", { length: s.units.length })}</p>
                  <ul className="mt-1 space-y-1 text-sm">
                    {s.units.map((u) => (
                      <li key={u.id}>
                        {t(u.label)} {u.contact_name && <span className="text-muted">· {u.contact_name}</span>}
                      </li>
                    ))}
                  </ul>
                  <Button size="sm" variant="ghost" className="mt-1 -ml-3" onClick={() => setUnitFor(s.id)}>
                    <Plus className="h-4 w-4" />{" "}{t("Add unit")}</Button>
                </div>
              )}
              <Link href="/book?service=waste-bin" className="mt-2 inline-flex h-10 items-center text-sm font-semibold text-brand-700">{t("Book a pickup here →")}</Link>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={t("Add waste site")} footer={<Button block size="lg" onClick={() => void create()} loading={busy === "create"}>{t("Save site")}</Button>}>
        <div className="space-y-3 pb-2">
          <Field label={t("Name")} htmlFor="sn">
            <Input id="sn" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Home, Mensah compound…")} />
          </Field>
          <PlaceField label={t("Location")} value={place} onPick={setPlace} placeholder={t("Choose location")} />
          <Field label={t("City / town")} htmlFor="sc">
            <Input id="sc" value={city} onChange={(e) => setCity(e.target.value)} placeholder={t("Accra")} />
          </Field>
          <label className="flex h-12 items-center gap-3 font-semibold">
            <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} className="h-5 w-5 accent-brand-700" />{" "}{t("Several flats or shops share this site")}</label>
        </div>
      </Sheet>
      <Sheet open={unitFor != null} onClose={() => setUnitFor(null)} title={t("Add unit")} footer={<Button block size="lg" onClick={() => void addUnit()} loading={busy === "unit"}>{t("Save unit")}</Button>}>
        <div className="space-y-3 pb-2">
          <Field label={t("Unit name")} htmlFor="ul">
            <Input id="ul" value={unit.label} onChange={(e) => setUnit((u) => ({ ...u, label: e.target.value }))} placeholder={t("Flat 2B")} />
          </Field>
          <Field label={t("Contact name (optional)")} htmlFor="ucn">
            <Input id="ucn" value={unit.contact_name} onChange={(e) => setUnit((u) => ({ ...u, contact_name: e.target.value }))} />
          </Field>
          <Field label={t("Contact phone (optional)")} htmlFor="ucp">
            <Input id="ucp" type="tel" value={unit.contact_phone} onChange={(e) => setUnit((u) => ({ ...u, contact_phone: e.target.value }))} />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
