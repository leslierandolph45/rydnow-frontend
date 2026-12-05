"use client";

import { Camera, Check, ChevronRight, Circle, FileUp, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useAction, useQuery, useToast } from "@/components/providers";
import { Badge, Button, Card, ErrorState, Field, Input, Notice, Section, Sheet, ServiceIcon, Skeleton, TopBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dateOnly } from "@/lib/format";
import { ACTION_HREF } from "@/lib/rider";

const DOC_TONE: Record<string, "green" | "gold" | "red" | "grey" | "blue"> = { approved: "green", verified: "green", pending: "gold", uploaded: "gold", under_review: "blue", rejected: "red", expired: "red", missing: "grey", expiring: "gold" };
const VERIFY: Record<string, { label: string; tone: "green" | "gold" | "red" | "blue" | "grey"; body: string }> = {
  pending: { label: "Getting started", tone: "grey", body: "Finish the steps below, then send your details for review." },
  documents_pending: { label: "Documents needed", tone: "gold", body: "Upload the documents for the services you want to ride." },
  under_review: { label: "Under review", tone: "blue", body: "Our team is checking your details. This usually takes 1–2 working days." },
  approved: { label: "Approved", tone: "green", body: "You're verified. Go online to start earning." },
  verified: { label: "Approved", tone: "green", body: "You're verified. Go online to start earning." },
  rejected: { label: "Changes needed", tone: "red", body: "Please fix the items below and send again." },
  suspended: { label: "Suspended", tone: "red", body: "Your account is paused. Please contact support." },
};

export default function Onboarding() {
  const status = useQuery(() => api.rider.status(), []);
  const req = useQuery(() => api.rider.requirements(), []);
  const { busy, run } = useAction();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const selfieRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ type: string; label: string; needsExpiry: boolean } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [expiry, setExpiry] = useState("");
  const [docNo, setDocNo] = useState("");
  const [uploading, setUploading] = useState(false);

  const s = status.data;
  const v = VERIFY[s?.verification_status ?? "pending"] ?? { label: s?.verification_status ?? "", tone: "grey" as const, body: "" };
  const allDocsIn = req.data?.services.some((svc) => svc.qualification && svc.documents.every((d) => d.status !== "missing"));

  function startUpload(type: string, label: string, needsExpiry: boolean) {
    setPending({ type, label, needsExpiry });
    setFile(null);
    setExpiry("");
    setDocNo("");
    fileRef.current?.click();
  }
  async function upload() {
    if (!pending || !file) return;
    if (pending.needsExpiry && !expiry) return toast("error", "Add the expiry date shown on the document.");
    setUploading(true);
    try {
      await api.rider.uploadDocument({ document_type: pending.type, file, expiry_date: expiry || undefined, document_number: docNo || undefined });
      toast("success", `${pending.label} uploaded`);
      setPending(null);
      req.reload();
      status.reload();
    } catch (e) {
      toast("error", errorMessage(e));
    } finally {
      setUploading(false);
    }
  }
  async function selfie(f: File) {
    const r = await run("selfie", () => api.rider.uploadSelfie(f), "Selfie uploaded");
    if (r) status.reload();
  }

  return (
    <div>
      <TopBar title="Get ready to ride" back="/rider" />
      {status.loading ? (
        <Skeleton className="h-40 rounded-3xl" />
      ) : status.error || !s ? (
        <ErrorState message={status.error || ""} onRetry={status.reload} />
      ) : (
        <>
          <Card>
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-9 w-9 text-brand-700" />
              <div className="flex-1">
                <p className="text-xs font-semibold uppercase text-muted">Account status</p>
                <p className="text-lg font-extrabold" data-testid="verification-status">{v.label}</p>
              </div>
              <Badge tone={v.tone}>{s.onboarding.percent}%</Badge>
            </div>
            <p className="mt-2 text-sm text-muted">{v.body}</p>
            {s.rejection_reason && <Notice tone="red" className="mt-3">{s.rejection_reason}</Notice>}
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={s.onboarding.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-gold-400" style={{ width: `${s.onboarding.percent}%` }} />
            </div>
          </Card>

          <Section title="Your checklist" className="mt-5">
            <ol className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
              {s.onboarding.steps.map((st, i) => {
                const href = ACTION_HREF[st.action];
                const inner = (
                  <>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${st.done ? "bg-emerald-600 text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{st.done ? <Check className="h-4 w-4" /> : <span className="text-sm font-bold">{i + 1}</span>}</span>
                    <span className={`flex-1 font-semibold ${st.done ? "text-muted line-through decoration-1" : ""}`}>{st.title}</span>
                    {!st.done && href && <ChevronRight className="h-5 w-5 text-muted" />}
                  </>
                );
                return (
                  <li key={st.key}>
                    {!st.done && href && href !== "/rider/onboarding" ? (
                      <Link href={href} className="flex min-h-14 items-center gap-3 px-4">
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex min-h-14 items-center gap-3 px-4">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Section>
        </>
      )}

      <Section title="Services and documents" className="mt-6">
        {req.loading ? (
          <Skeleton className="h-48" />
        ) : req.error || !req.data ? (
          <ErrorState message={req.error || ""} onRetry={req.reload} />
        ) : (
          <div className="space-y-3">
            {req.data.services.map((svc) => (
              <Card key={svc.service}>
                <div className="flex items-center gap-3">
                  <ServiceIcon value={svc.service} size={42} />
                  <div className="flex-1">
                    <p className="font-bold">{svc.name}</p>
                    <p className="text-xs text-muted">{svc.qualification ? `Application: ${svc.qualification.status.replace(/_/g, " ")}` : "Not applied yet"}</p>
                  </div>
                  {svc.qualification ? (
                    <Badge tone={DOC_TONE[svc.qualification.status] ?? "grey"}>{svc.qualification.status.replace(/_/g, " ")}</Badge>
                  ) : (
                    <Button size="sm" onClick={() => void run(`apply${svc.service}`, () => api.rider.applyService(svc.service), `Applied for ${svc.name}`).then((r) => r && req.reload())} loading={busy === `apply${svc.service}`}>
                      Apply
                    </Button>
                  )}
                </div>
                {svc.qualification?.notes && <p className="mt-2 text-sm text-red-600">{svc.qualification.notes}</p>}
                <ul className="mt-3 space-y-2">
                  {svc.documents.map((d) => (
                    <li key={d.document_type} className="flex items-center gap-3 rounded-2xl bg-surface p-3">
                      {d.status === "missing" ? <Circle className="h-5 w-5 text-muted" /> : <Check className={`h-5 w-5 ${d.status === "rejected" ? "text-red-600" : "text-emerald-600"}`} />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{d.label}</p>
                        <p className="text-xs text-muted">
                          {d.status === "missing" ? "Not uploaded" : d.status.replace(/_/g, " ")}
                          {d.expiry_date ? ` · expires ${dateOnly(d.expiry_date)}` : ""}
                        </p>
                        {d.notes && <p className="text-xs text-red-600">{d.notes}</p>}
                      </div>
                      <Button size="sm" variant={d.status === "missing" || d.status === "rejected" || d.status === "expired" ? "primary" : "secondary"} onClick={() => startUpload(d.document_type, d.label, d.needs_expiry)}>
                        <FileUp className="h-4 w-4" /> {d.status === "missing" ? "Upload" : "Replace"}
                      </Button>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </Section>

      <Section title="Selfie" className="mt-6">
        <Card className="flex items-center gap-3">
          <Camera className="h-8 w-8 text-gold-600" />
          <div className="flex-1">
            <p className="font-semibold">Clear photo of your face</p>
            <p className="text-xs text-muted">Good light, no helmet or sunglasses. We match it with your Ghana Card.</p>
          </div>
          <Button size="sm" variant="gold" onClick={() => selfieRef.current?.click()} loading={busy === "selfie"}>
            Take selfie
          </Button>
          <input ref={selfieRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => e.target.files?.[0] && void selfie(e.target.files[0])} />
        </Card>
      </Section>

      {s && !["approved", "verified", "under_review"].includes(s.verification_status) && (
        <Button block size="lg" variant="gold" className="mt-6" disabled={!allDocsIn} loading={busy === "submit"} onClick={() => void run("submit", () => api.rider.submitReview(), "Sent for review. We'll notify you.").then((r) => r && status.reload())}>
          Send for review
        </Button>
      )}
      {s && !allDocsIn && !["approved", "verified"].includes(s.verification_status) && <p className="mt-2 text-center text-xs text-muted">Apply for a service and upload its documents to send for review.</p>}

      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setFile(f);
          else setPending(null);
        }}
      />
      <Sheet open={!!pending && !!file} onClose={() => setPending(null)} title={`Upload ${pending?.label ?? ""}`} footer={<Button block size="lg" loading={uploading} onClick={() => void upload()}>Upload</Button>}>
        <div className="space-y-3 pb-2">
          <Notice>{file?.name}</Notice>
          <Field label="Document number (optional)" htmlFor="dn">
            <Input id="dn" value={docNo} onChange={(e) => setDocNo(e.target.value)} />
          </Field>
          {pending?.needsExpiry && (
            <Field label="Expiry date" htmlFor="ex">
              <Input id="ex" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </Field>
          )}
        </div>
      </Sheet>
    </div>
  );
}
