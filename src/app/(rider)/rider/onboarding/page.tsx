"use client";

import { Camera, Check, ChevronRight, FileUp, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, Empty, ErrorState, Field, Input, Notice, Section, Sheet, ServiceIcon, Skeleton, TopBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { prepareDocumentFile } from "@/lib/documents";
import { dateOnly } from "@/lib/format";
import { documentsReadyForReview, isStepDone, serviceTripReason, uploadDocumentGroups } from "@/lib/rider-onboarding";
import { ACTION_HREF } from "@/lib/rider";
import type { Onboarding, OnboardingDocument, OnboardingService, OnboardingStep } from "@/lib/types";

import { useT } from "@/lib/i18n";
import { SupportContact } from "@/components/SupportContact";
import { tr } from "@/lib/translate";
const TONE: Record<string, "green" | "gold" | "red" | "grey" | "blue"> = {
  approved: "green",
  verified: "green",
  pending: "gold",
  under_review: "blue",
  rejected: "red",
  expired: "red",
  suspended: "red",
  not_started: "grey",
  not_applied: "grey",
  missing: "grey",
};

const VERIFY: Record<string, { label: string; tone: "green" | "gold" | "red" | "blue" | "grey"; body: string }> = {
  pending: { label: "Getting started", tone: "grey", body: "Finish your documents, then submit them for review." },
  documents_pending: { label: "Documents needed", tone: "gold", body: "Upload the documents for the services you want to ride." },
  under_review: { label: "Under review", tone: "blue", body: "Our team is checking your details. This usually takes 1–2 working days." },
  approved: { label: "Approved", tone: "green", body: "You're verified. You still need a service approval before you can receive those trips." },
  verified: { label: "Approved", tone: "green", body: "You're verified. You can receive trips for each service that is approved." },
  rejected: { label: "Changes needed", tone: "red", body: "Fix the items below and submit for review again." },
  suspended: { label: "Suspended", tone: "red", body: "Your account is paused. Please contact support." },
};

function stepStatus(st: OnboardingStep): string {
  return st.status || (st.done ? "approved" : "not_started");
}

function labelFor(status: string): string {
  if (status === "approved" || status === "verified") return "Approved";
  if (status === "pending") return "Pending";
  if (status === "under_review") return tr("Under review");
  if (status === "rejected") return "Rejected";
  if (status === "expired") return "Expired";
  if (status === "suspended") return "Suspended";
  if (status === "not_applied") return tr("Not applied");
  if (status === "not_started" || status === "missing") return tr("Not started");
  return status.replace(/_/g, " ");
}

function canReplace(status: string) {
  return status === "not_started" || status === "missing" || status === "rejected" || status === "expired";
}

export default function Onboarding() {
  return (
    <Suspense fallback={<Skeleton className="h-40 rounded-3xl" />}>
      <OnboardingInner />
    </Suspense>
  );
}

function OnboardingInner() {
  const { t } = useT();
  const params = useSearchParams();
  const step = params.get("step");
  const serviceFilter = params.get("service");
  const onboard = useQuery(() => api.rider.onboarding(), []);
  const status = useQuery(() => api.rider.status(), []);
  const raw = onboard.data ?? status.data?.onboarding ?? null;
  const ob = raw ? { ...raw, services: raw.services ?? [], blockers: raw.blockers ?? [], steps: raw.steps ?? [] } : null;
  const loading = onboard.loading && status.loading && !ob;
  const error = !ob ? onboard.error || status.error : "";

  return (
    <div>
      <TopBar title={t(stepTitle(step))} back={step ? "/rider/onboarding" : "/rider"} />
      {loading ? (
        <Skeleton className="h-40 rounded-3xl" />
      ) : error || !ob ? (
        <ErrorState message={t(error ?? "") || t("We couldn't load your checklist.")} onRetry={() => { onboard.reload(); status.reload(); }} />
      ) : step === "documents" ? (
        <DocumentsScreen ob={ob} serviceFilter={serviceFilter} loadError={onboard.error} onRetry={() => { onboard.reload(); status.reload(); }} onChanged={() => { onboard.reload(); status.reload(); }} />
      ) : step === "verified" ? (
        <VerifiedScreen ob={ob} verification={status.data?.verification_status} rejection={status.data?.rejection_reason} onChanged={() => { onboard.reload(); status.reload(); }} />
      ) : step === "service" ? (
        <ServiceScreen ob={ob} onChanged={() => { onboard.reload(); status.reload(); }} />
      ) : (
        <Checklist ob={ob} verification={status.data?.verification_status} rejection={status.data?.rejection_reason} onChanged={() => { onboard.reload(); status.reload(); }} />
      )}
    </div>
  );
}

function stepTitle(step: string | null) {
  if (step === "documents") return tr("Upload your documents");
  if (step === "verified") return tr("Get verified");
  if (step === "service") return tr("Get approved for a service");
  return tr("Get ready to ride");
}

function Checklist({ ob, verification, rejection, onChanged }: { ob: Onboarding; verification?: string; rejection?: string; onChanged: () => void }) {
  const { t } = useT();
  const vKey = verification || ob.steps.find((s) => s.key === "verified")?.verification_status || "pending";
  const v = VERIFY[vKey] ?? { label: vKey, tone: "grey" as const, body: "" };
  const percent = Number.isFinite(ob.percent) ? ob.percent : Math.round((ob.steps.filter(isStepDone).length / Math.max(1, ob.steps.length)) * 100);
  const showSubmit = !["under_review", "verified", "approved"].includes(vKey);
  return (
    <>
      <Card>
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-9 w-9 text-brand-700" />
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase text-muted">{t("Account status")}</p>
            <p className="text-lg font-extrabold" data-testid="verification-status">{t(v.label)}</p>
          </div>
          <Badge tone={v.tone}>{percent}%</Badge>
        </div>
        <p className="mt-2 text-sm text-muted">{t(v.body)}</p>
        {(rejection || ob.steps.find((s) => s.key === "verified")?.reason) && vKey === "rejected" && (
          <Notice tone="red" className="mt-3">{t(rejection ?? "") || t(ob.steps.find((s) => s.key === "verified")?.reason ?? "")}</Notice>
        )}
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-gold-400" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">{t("{completed} of {total} steps approved", { completed: ob.completed, total: ob.total })}</p>
      </Card>

      <Section title={t("Your checklist")} className="mt-5">
        <ol className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
          {ob.steps.map((st, i) => {
            const href = ACTION_HREF[st.action] || "/rider/onboarding";
            const done = isStepDone(st);
            const status = stepStatus(st);
            return (
              <li key={st.key}>
                <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-2">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${done ? "bg-emerald-600 text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{done ? <Check className="h-4 w-4" /> : <span className="text-sm font-bold">{i + 1}</span>}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block font-semibold ${done ? "text-muted" : ""}`}>{t(st.title)}</span>
                    {!done && <span className={`block text-xs ${status === "rejected" ? "text-red-700" : "text-muted"}`}>{t(st.reason) || t(labelFor(status))}</span>}
                  </span>
                  <Badge tone={TONE[status] ?? "grey"}>{t(labelFor(status))}</Badge>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ol>
      </Section>

      {showSubmit && <SubmitReview ob={ob} onChanged={onChanged} />}
      <SupportContact prompt="Need help with your documents or approval? Email us at" subject="Rider onboarding and documents" className="mt-6" />
    </>
  );
}

function SubmitReview({ ob, onChanged }: { ob: Onboarding; onChanged: () => void }) {
  const { t } = useT();
  const { busy, run } = useAction();
  const applied = ob.services.filter((s) => s.qualification_status !== "not_applied").map((s) => ({ service: s.service, status: s.qualification_status }));
  const ready = documentsReadyForReview(ob.services, applied);
  return (
    <div className="mt-6">
      <Button
        block
        size="lg"
        variant="gold"
        disabled={!ready}
        loading={busy === "submit"}
        onClick={() => void run("submit", () => api.rider.submitReview(), t("Submitted for review. We'll notify you.")).then((r) => r && onChanged())}
      >{t("Submit for review")}</Button>
      {!ready && <p className="mt-2 text-center text-xs text-muted">{t("Upload every required document before you submit. Rejected documents need a new photo or file.")}</p>}
    </div>
  );
}

function DocumentsScreen({ ob, serviceFilter, loadError, onRetry, onChanged }: { ob: Onboarding; serviceFilter: string | null; loadError: string | null; onRetry: () => void; onChanged: () => void }) {
  const { t } = useT();
  const toast = useToast();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<OnboardingDocument | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [expiry, setExpiry] = useState("");
  const [docNo, setDocNo] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const docs = useQuery(() => api.rider.documents(), []);
  const services = uploadDocumentGroups(ob.services, serviceFilter, docs.data);
  const applied = ob.services.some((s) => s.qualification_status && s.qualification_status !== "not_applied");

  function openDoc(doc: OnboardingDocument) {
    if (doc.status === "pending") return;
    setPending(doc);
    setFile(null);
    setExpiry(doc.expiry_date?.slice(0, 10) || "");
    setDocNo("");
    setProgress(null);
    setUploadError(null);
  }

  async function take(picked: File | undefined) {
    if (!picked) return;
    try {
      const ready = await prepareDocumentFile(picked);
      setFile(ready);
    } catch (e) {
      setFile(null);
      toast("error", e instanceof Error ? e.message : t("Could not use that file."));
    }
  }

  async function upload() {
    if (!pending || !file || progress != null) return;
    if (pending.needs_expiry && !expiry) return toast("error", t("Add the expiry date shown on the document."));
    setProgress(0);
    setUploadError(null);
    try {
      await api.rider.uploadDocument(
        { document_type: pending.document_type, file, expiry_date: expiry || undefined, document_number: docNo || undefined },
        (pct) => setProgress(pct),
      );
      toast("success", t("{label} uploaded. It's pending review.", { label: t(pending.label) }));
      setPending(null);
      setFile(null);
      docs.reload();
      onChanged();
    } catch (e) {
      const message = errorMessage(e);
      setUploadError(message);
      toast("error", message);
      setProgress(null);
    }
  }

  return (
    <>
      <p className="text-sm text-muted">{t("JPG, PNG, or PDF, up to 5 MB. Large photos are reduced on your phone before they upload. A rejected document can be uploaded again.")}</p>
      {!applied && <Notice className="mt-3">{t("You haven't applied for a service yet. These are the documents we need to review your account. You can also choose a service first.")}</Notice>}
      {(loadError || docs.error) && (
        <Notice tone="red" className="mt-3">
          {t(loadError ?? "") || t(docs.error ?? "")}{" "}
          <button type="button" className="font-bold underline" onClick={() => { docs.reload(); onRetry(); }}>{t("Retry")}</button>
        </Notice>
      )}
      <div className="mt-4 space-y-3">
        {services.map((svc) => (
          <Card key={svc.service}>
            <div className="flex items-center gap-3">
              <ServiceIcon value={svc.service} size={42} />
              <div className="flex-1">
                <p className="font-bold">{t(svc.name)}</p>
                <p className="text-xs text-muted">{t(labelFor(svc.qualification_status))}{svc.reason ? ` · ${svc.reason}` : ""}</p>
              </div>
              <Badge tone={TONE[svc.status] ?? "grey"}>{t(labelFor(svc.qualification_status))}</Badge>
            </div>
            <ul className="mt-3 space-y-2">
              {svc.documents.map((d) => (
                <DocumentRow key={`${svc.service}-${d.document_type}`} doc={d} onUpload={() => openDoc(d)} />
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <SubmitReview ob={{ ...ob, services }} onChanged={onChanged} />
      <SupportContact prompt="Need help with your documents or approval? Email us at" subject="Rider onboarding and documents" className="mt-6" />

      <input ref={cameraRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.pdf,.webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
      <Sheet
        open={!!pending}
        onClose={() => progress == null && setPending(null)}
        title={pending ? (canReplace(pending.status) && pending.status !== "not_started" && pending.status !== "missing" ? t("Upload {label} again", { label: t(pending.label) }) : t("Upload {label}", { label: t(pending.label) })) : t("Upload")}
        footer={<Button block size="lg" loading={progress != null} disabled={!file} onClick={() => void upload()}>{t("Upload")}</Button>}
      >
        <div className="space-y-3 pb-2">
          {pending?.reason && <Notice tone="red">{t(pending.reason)}</Notice>}
          {uploadError && (
            <Notice tone="red">
              {t(uploadError)}{" "}
              <button type="button" className="font-bold underline" onClick={() => void upload()}>{t("Retry")}</button>
            </Notice>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => {
              const input = cameraRef.current;
              if (!input) return;
              input.setAttribute("capture", pending?.document_type === "selfie" ? "user" : "environment");
              input.click();
            }} disabled={progress != null}>
              <Camera className="h-4 w-4" />{" "}{t("Camera")}</Button>
            <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={progress != null}>
              <FileUp className="h-4 w-4" />{" "}{t("Choose file")}</Button>
          </div>
          {file && <Notice>{t("{name} · {max} KB", { name: file.name, max: Math.max(1, Math.round(file.size / 1024)) })}</Notice>}
          {progress != null && (
            <div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted">{t("Uploading… {progress}%", { progress: progress })}</p>
            </div>
          )}
          <Field label={t("Document number (optional)")} htmlFor="dn">
            <Input id="dn" value={docNo} onChange={(e) => setDocNo(e.target.value)} />
          </Field>
          {pending?.needs_expiry && (
            <Field label={t("Expiry date")} htmlFor="ex">
              <Input id="ex" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </Field>
          )}
        </div>
      </Sheet>
    </>
  );
}

function DocumentRow({ doc, onUpload }: { doc: OnboardingDocument; onUpload: () => void }) {
  const { t } = useT();
  const status = doc.status || "not_started";
  const reason = doc.reason || doc.notes || "";
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-surface p-3">
      {status === "approved" ? <Check className="h-5 w-5 shrink-0 text-emerald-600" /> : <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${status === "rejected" || status === "expired" ? "bg-red-500" : status === "pending" ? "bg-gold-500" : "bg-slate-300"}`} />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t(doc.label)}</p>
        <p className="text-xs text-muted">
          {t(labelFor(status))}
          {doc.expiry_date ? t(" · expires {dateOnly}", { dateOnly: dateOnly(doc.expiry_date) }) : ""}
        </p>
        {reason && status === "rejected" && <p className="text-xs text-red-700">{t(reason)}</p>}
      </div>
      {status === "pending" ? (
        <Badge tone="gold">{t("Pending")}</Badge>
      ) : (
        <Button size="sm" variant={canReplace(status) ? "primary" : "secondary"} onClick={onUpload}>
          {status === "rejected" || status === "expired" ? t("Upload again") : status === "approved" ? t("Replace") : t("Upload")}
        </Button>
      )}
    </li>
  );
}

function VerifiedScreen({ ob, verification, rejection, onChanged }: { ob: Onboarding; verification?: string; rejection?: string; onChanged: () => void }) {
  const { t } = useT();
  const step = ob.steps.find((s) => s.key === "verified");
  const vKey = verification || step?.verification_status || "pending";
  const v = VERIFY[vKey] ?? { label: vKey, tone: "grey" as const, body: step?.reason || "" };
  const showSubmit = !["under_review", "verified", "approved"].includes(vKey);
  return (
    <>
      <Card>
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-9 w-9 text-brand-700" />
          <div>
            <p className="text-xs font-semibold uppercase text-muted">{t("Verification")}</p>
            <p className="text-lg font-extrabold" data-testid="verification-status">{t(v.label)}</p>
          </div>
          <Badge tone={v.tone} className="ml-auto">{t(labelFor(stepStatus(step ?? { key: "verified", title: "", status: "not_started", done: false, reason: "", action: "" })))}</Badge>
        </div>
        <p className="mt-2 text-sm text-muted">{t(step?.reason ?? "") || t(v.body)}</p>
        {rejection && <Notice tone="red" className="mt-3">{t(rejection)}</Notice>}
      </Card>
      <Section title={t("What happens next")} className="mt-5">
        <Card className="space-y-2 text-sm text-muted">
          <p>{t("Submit for review once every required document is uploaded. Our team approves your account, then approves each service on its own.")}</p>
          <p>{t("You can't go online until the account is verified and at least one service is approved.")}</p>
        </Card>
      </Section>
      {vKey === "under_review" && <Notice tone="blue" className="mt-4">{t("Submitted for review. We'll notify you when it's decided.")}</Notice>}
      {showSubmit && <SubmitReview ob={ob} onChanged={onChanged} />}
      <SupportContact prompt="Need help with your documents or approval? Email us at" subject="Rider onboarding and documents" className="mt-6" />
    </>
  );
}

function ServiceScreen({ ob, onChanged }: { ob: Onboarding; onChanged: () => void }) {
  const { t } = useT();
  const { busy, run } = useAction();
  const anyApproved = ob.services.some((s) => s.qualification_status === "approved");
  return (
    <>
      {!anyApproved && <Notice tone="gold">{t("You can't go online or receive trips until at least one service is approved.")}</Notice>}
      {ob.services.length === 0 && (
        <div className="mt-3">
          <Empty
            title={t("Services aren't loading yet")}
            body={t("We couldn't load the list of services you can apply for. Check your connection and try again. If it keeps happening, contact support.")}
            action={<Button size="sm" onClick={onChanged}>{t("Try again")}</Button>}
          />
        </div>
      )}
      <div className={`space-y-3 ${anyApproved ? "" : "mt-3"}`}>
        {ob.services.map((svc) => (
          <ServiceCard key={svc.service} svc={svc} busy={busy} run={run} onChanged={onChanged} />
        ))}
      </div>
      <SupportContact prompt="Need help with a service approval? Email us at" subject="Rider service approval" className="mt-6" />
    </>
  );
}

function ServiceCard({ svc, busy, run, onChanged }: { svc: OnboardingService; busy: string | null; run: ReturnType<typeof useAction>["run"]; onChanged: () => void }) {
  const { t } = useT();
  const reason = serviceTripReason(svc);
  const rejected = svc.qualification_status === "rejected" || svc.qualification_status === "expired" || svc.qualification_status === "suspended";
  return (
    <Card>
      <div className="flex items-center gap-3">
        <ServiceIcon value={svc.service} size={42} />
        <div className="flex-1">
          <p className="font-bold">{t(svc.name)}</p>
          <p className="text-xs text-muted">{t(labelFor(svc.qualification_status))}</p>
        </div>
        <Badge tone={TONE[svc.qualification_status] ?? TONE[svc.status] ?? "grey"}>{t(labelFor(svc.qualification_status))}</Badge>
      </div>
      {reason && <p className="mt-2 text-sm text-red-700">{t(reason)}</p>}
      {svc.qualification_status === "approved" && <p className="mt-2 text-sm text-emerald-800">{t("You can receive {name} trips.", { name: svc.name })}</p>}
      {svc.qualification_status === "pending" && <p className="mt-2 text-sm text-muted">{t("Waiting for approval. Approving another service does not approve this one.")}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {svc.qualification_status === "not_applied" && (
          <Button size="sm" loading={busy === `apply${svc.service}`} onClick={() => void run(`apply${svc.service}`, () => api.rider.applyService(svc.service), t("Applied for {name}", { name: svc.name })).then((r) => r && onChanged())}>{t("Apply")}</Button>
        )}
        {rejected && svc.qualification_id != null && (
          <Button size="sm" loading={busy === `re${svc.service}`} onClick={() => void run(`re${svc.service}`, () => api.rider.resubmitService(svc.qualification_id!), t("Sent for approval again")).then((r) => r && onChanged())}>{t("Submit again")}</Button>
        )}
        <Link href={`/rider/onboarding?step=documents&service=${svc.service}`} className="inline-flex h-9 items-center rounded-xl bg-surface px-3 text-sm font-semibold ring-1 ring-line">{t("Documents")}</Link>
      </div>
    </Card>
  );
}
