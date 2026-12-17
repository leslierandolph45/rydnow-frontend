"use client";

import { Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAction, useAuth, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Field, Input, Notice, Section, Select, Skeleton, TopBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { prepareDocumentFile } from "@/lib/documents";
import { initials, normalisePhone, prettyPhone } from "@/lib/format";
import { EMERGENCY_KEYS, isDirty, unsavedKeys } from "@/lib/rider-profile-save";
import { LANGUAGES, useT } from "@/lib/i18n";
import type { RiderProfile } from "@/lib/types";
import { tr } from "@/lib/translate";

const FIELDS: { key: keyof RiderProfile; label: string; type?: string; group: string; placeholder?: string }[] = [
  { key: "full_name", label: "Full name", group: "You" },
  { key: "date_of_birth", label: "Date of birth", type: "date", group: "You" },
  { key: "ghana_card_number", label: "Ghana Card number", group: "You", placeholder: "GHA-000000000-0" },
  { key: "city", label: "City / town", group: "You", placeholder: "Accra" },
  { key: "address", label: "Home address", group: "You" },
  { key: "motorbike_model", label: "Bike make and model", group: "Motorbike", placeholder: "Haojue 125" },
  { key: "motorbike_plate_number", label: "Plate number", group: "Motorbike", placeholder: "M-24-GR 1234" },
  { key: "motorbike_color", label: "Colour", group: "Motorbike" },
  { key: "motorbike_year", label: "Year", type: "number", group: "Motorbike" },
  { key: "license_number", label: "Licence number", group: "Licence" },
  { key: "license_expiry_date", label: "Licence expiry", type: "date", group: "Licence" },
  { key: "emergency_contact_name", label: "Contact name", group: "Emergency contact" },
  { key: "emergency_contact_phone", label: "Contact phone", type: "tel", group: "Emergency contact" },
  { key: "emergency_contact_relationship", label: "Relationship", group: "Emergency contact" },
];

export default function RiderProfilePage() {
  const { t } = useT();
  const { refreshMe } = useAuth();
  const toast = useToast();
  const q = useQuery(() => api.profile.get() as Promise<RiderProfile>, []);
  const { busy, run } = useAction();
  const [f, setF] = useState<Record<string, string>>({});
  const photo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!q.data) return;
    const x: Record<string, string> = {};
    for (const fl of FIELDS) x[fl.key] = q.data[fl.key] == null ? "" : String(q.data[fl.key]);
    x.gender = q.data.gender || "";
    x.preferred_language = q.data.preferred_language || "en";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setF(x);
  }, [q.data]);
  useEffect(() => {
    if (!q.data || window.location.hash !== "#emergency") return;
    document.getElementById("emergency")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [q.data]);
  function bodyFromForm(): Record<string, unknown> {
    const body: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(f)) {
      if (k === "emergency_contact_phone") {
        body[k] = v ? normalisePhone(v) || v : "";
        continue;
      }
      body[k] = k === "motorbike_year" ? (v ? Number(v) : null) : (k.endsWith("_date") || k === "date_of_birth") && !v ? null : v;
    }
    return body;
  }
  const fieldKeys = [...FIELDS.map((x) => x.key as string), "gender", "preferred_language"];
  const dirty = isDirty(f, q.data as unknown as Record<string, unknown> | null, fieldKeys);

  /** Save, then read the profile back from the server. The success toast only shows if the server kept the values. */
  async function persist(key: string, body: Record<string, unknown>, successText: string, checkKeys?: readonly string[]) {
    const sent = await run(key, () => api.profile.update(body) as Promise<RiderProfile>);
    if (!sent) return;
    let fresh: RiderProfile = sent;
    try {
      fresh = (await api.profile.get()) as RiderProfile;
    } catch {
      // Fall back to the save response if the reload fails.
    }
    q.setData(fresh);
    void refreshMe();
    const lost = unsavedKeys(body, fresh as unknown as Record<string, unknown>, checkKeys);
    if (lost.length) {
      toast("error", t("Your changes weren't saved. Please try again."));
      return;
    }
    toast("success", successText);
  }
  async function save() {
    const phone = f.emergency_contact_phone?.trim();
    if (phone && !normalisePhone(phone)) return toast("error", t("Enter a Ghana phone number for your emergency contact."));
    await persist("save", bodyFromForm(), "Profile saved");
  }
  async function saveEmergency() {
    const phone = normalisePhone(f.emergency_contact_phone || "");
    if (!f.emergency_contact_name?.trim() || !phone) return toast("error", t("Add a name and a Ghana phone number."));
    await persist(
      "emergency",
      {
        emergency_contact_name: f.emergency_contact_name.trim(),
        emergency_contact_phone: phone,
        emergency_contact_relationship: (f.emergency_contact_relationship || "").trim(),
      },
      "Emergency contact saved",
      EMERGENCY_KEYS,
    );
  }
  async function uploadPhoto(file: File) {
    try {
      const prepared = await prepareDocumentFile(file);
      if (prepared.type === "application/pdf") return toast("error", t("Please choose a photo, not a PDF."));
      const r = await run("photo", () => api.profile.photo(prepared), t("Photo updated"));
      if (r) q.setData(r);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : errorMessage(e));
    }
  }
  const p = q.data;
  const groups = [...new Set(FIELDS.map((x) => x.group))];
  return (
    <div className="pb-6">
      <TopBar title={t("Profile")} back="/rider/account" />
      {q.loading ? (
        <Skeleton className="h-96" />
      ) : q.error || !p ? (
        <ErrorState message={t(q.error ?? "") || ""} onRetry={q.reload} />
      ) : (
        <>
          <Card className="flex items-center gap-4">
            <button type="button" onClick={() => photo.current?.click()} className="relative" aria-label={t("Change profile photo")}>
              {p.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photo_url} alt="" className="h-20 w-20 rounded-full object-cover ring-4 ring-gold-200" />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-700 text-2xl font-bold text-white ring-4 ring-gold-200">{initials(p.full_name)}</span>
              )}
              <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-gold-400 text-brand-900 ring-2 ring-white">
                <Camera className="h-4 w-4" />
              </span>
            </button>
            <input ref={photo} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" capture="user" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void uploadPhoto(file); }} />
            <div className="flex-1">
              <p className="text-lg font-bold">{p.full_name}</p>
              <p className="text-sm text-muted">
                {p.rider_code} · {prettyPhone(p.phone)}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${p.profile_completion}%` }} />
                </div>
                <Badge tone={p.profile_completion >= 100 ? "green" : "gold"}>{p.profile_completion}%</Badge>
              </div>
            </div>
          </Card>
          {p.profile_missing_fields.length > 0 && <p className="mt-2 text-sm text-muted">{t("Still needed: {join}.", { join: p.profile_missing_fields.map((x) => x.replace(/_/g, " ")).join(", ") })}</p>}
          {p.profile_missing_fields.includes("profile_photo") && <Notice tone="gold" className="mt-3">{t("Add a clear profile photo. Your checklist stays incomplete until the photo is saved.")}</Notice>}
          {groups.map((g) => (
            <Section key={g} title={tr(g)} className="mt-5">
              <Card className="space-y-3" id={g === "Emergency contact" ? "emergency" : undefined}>
                {FIELDS.filter((x) => x.group === g).map((x) => (
                  <Field key={x.key} label={t(x.label)} htmlFor={x.key}>
                    <Input id={x.key} type={x.type ?? "text"} value={f[x.key] ?? ""} placeholder={t(x.placeholder ?? "")} onChange={(e) => setF((s) => ({ ...s, [x.key]: e.target.value }))} className={p.profile_missing_fields.includes(x.key) && !f[x.key] ? "ring-2 ring-gold-400" : ""} />
                  </Field>
                ))}
                {g === "You" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("Gender")} htmlFor="gender">
                      <Select id="gender" value={f.gender ?? ""} onChange={(e) => setF((s) => ({ ...s, gender: e.target.value }))}>
                        <option value="">{t("Select gender")}</option>
                        <option value="male">{t("Male")}</option>
                        <option value="female">{t("Female")}</option>
                        <option value="other">{t("Other")}</option>
                      </Select>
                    </Field>
                    <Field label={t("Language for SMS and calls")} hint={t("Used for text messages and calls from Rydnow. It does not change the app language.")} htmlFor="lang">
                      <Select id="lang" value={f.preferred_language ?? "en"} onChange={(e) => setF((s) => ({ ...s, preferred_language: e.target.value }))}>
                        {LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {t(l.label)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                )}
                {g === "Emergency contact" && (
                  <>
                    <p className="text-sm text-muted">{t("We call this person if you need help on a trip. Saving the name and phone completes that checklist step.")}</p>
                    <Button block onClick={() => void saveEmergency()} loading={busy === "emergency"}>{t("Save emergency contact")}</Button>
                    {p.emergency_contact_name && p.emergency_contact_phone ? (
                      <p className="text-sm font-semibold text-brand-700">{t("Saved emergency contact: {emergency_contact_name}", { emergency_contact_name: p.emergency_contact_name })}{p.emergency_contact_relationship ? ` (${p.emergency_contact_relationship})` : ""}</p>
                    ) : null}
                  </>
                )}
              </Card>
            </Section>
          ))}
          {dirty ? (
            <Button block size="lg" className="mt-5" onClick={() => void save()} loading={busy === "save"}>{t("Save profile")}</Button>
          ) : (
            <p className="mt-5 text-center text-sm font-semibold text-brand-700">{t("All changes saved")}</p>
          )}
        </>
      )}
    </div>
  );
}
