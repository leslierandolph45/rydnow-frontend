// Pure checklist rules from docs/rider-onboarding-api.md. The app renders the
// payload from GET /rider/onboarding/; demo mode builds the same shape here.
import type { Onboarding, OnboardingBlocker, OnboardingDocument, OnboardingService, OnboardingStep, StepStatus } from "./types";
import { tr } from "./translate.ts";

export const IDENTITY_DOCS = ["ghana_card_front", "ghana_card_back", "selfie"] as const;
export const BIKE_DOCS = ["licence_front", "licence_back", "insurance", "roadworthy", "bike_registration", "bike_photo"] as const;
export const SERVICE_DOCUMENTS: Record<string, readonly string[]> = {
  okada: [...IDENTITY_DOCS, ...BIKE_DOCS],
  parcel: [...IDENTITY_DOCS, ...BIKE_DOCS],
  "waste-bin": [...IDENTITY_DOCS, "proof_of_address", "licence_front"],
};
export const ACCOUNT_DOCUMENTS = ["ghana_card_front", "ghana_card_back", "selfie", "licence_front", "insurance", "roadworthy", "bike_photo"] as const;
export const EXPIRY_DOCUMENTS = new Set(["licence_front", "insurance", "roadworthy"]);
export const SERVICES = ["okada", "parcel", "waste-bin"] as const;

export const DOC_LABEL: Record<string, string> = {
  ghana_card_front: "Ghana Card (front)",
  ghana_card_back: "Ghana Card (back)",
  selfie: "Selfie holding Ghana Card",
  licence_front: "Driving licence (front)",
  licence_back: "Driving licence (back)",
  insurance: "Motorbike insurance",
  roadworthy: "Roadworthy certificate",
  bike_registration: "Motorbike registration",
  bike_photo: "Motorbike photo",
  proof_of_address: "Proof of address",
  waste_permit: "Waste collection permit",
};

export const SERVICE_NAME: Record<string, string> = {
  okada: "Okada",
  parcel: "Parcel",
  "waste-bin": "Waste collection",
};

const PROFILE_FIELDS: { key: string; label: string }[] = [
  { key: "full_name", label: "full_name" },
  { key: "phone", label: "phone" },
  { key: "profile_photo", label: "profile_photo" },
  { key: "date_of_birth", label: "date_of_birth" },
  { key: "gender", label: "gender" },
  { key: "ghana_card_number", label: "ghana_card_number" },
  { key: "city", label: "city" },
  { key: "address", label: "address" },
  { key: "motorbike_model", label: "motorbike_model" },
  { key: "motorbike_plate_number", label: "motorbike_plate_number" },
  { key: "motorbike_color", label: "motorbike_color" },
  { key: "license_number", label: "license_number" },
  { key: "license_expiry_date", label: "license_expiry_date" },
  { key: "emergency_contact_name", label: "emergency_contact_name" },
  { key: "emergency_contact_phone", label: "emergency_contact_phone" },
  { key: "momo_number", label: "momo_number" },
];

export type ProfileInput = {
  full_name?: string | null;
  phone?: string | null;
  photo_url?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  ghana_card_number?: string | null;
  city?: string | null;
  address?: string | null;
  motorbike_model?: string | null;
  motorbike_plate_number?: string | null;
  motorbike_color?: string | null;
  license_number?: string | null;
  license_expiry_date?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  momo_number?: string | null;
  momo_network?: string | null;
  momo_account_name?: string | null;
};

export type DocumentInput = {
  id: number;
  document_type: string;
  status: string;
  notes?: string;
  expiry_date?: string | null;
  uploaded_at?: string | null;
};

export type QualificationInput = {
  id: number;
  service: string;
  status: string;
  rejected_reason?: string;
  notes?: string;
};

export type OnboardingInput = {
  profile: ProfileInput;
  documents: DocumentInput[];
  qualifications: QualificationInput[];
  verification_status: string;
  rejection_reason?: string;
  wallet_eligible: boolean;
  wallet_issues?: string[];
  required_deposit?: string;
};

export function missingProfileFields(profile: ProfileInput): string[] {
  const value: Record<string, string> = {
    full_name: profile.full_name ?? "",
    phone: profile.phone ?? "",
    profile_photo: profile.photo_url ?? "",
    date_of_birth: profile.date_of_birth ?? "",
    gender: profile.gender ?? "",
    ghana_card_number: profile.ghana_card_number ?? "",
    city: profile.city ?? "",
    address: profile.address ?? "",
    motorbike_model: profile.motorbike_model ?? "",
    motorbike_plate_number: profile.motorbike_plate_number ?? "",
    motorbike_color: profile.motorbike_color ?? "",
    license_number: profile.license_number ?? "",
    license_expiry_date: profile.license_expiry_date ?? "",
    emergency_contact_name: profile.emergency_contact_name ?? "",
    emergency_contact_phone: profile.emergency_contact_phone ?? "",
    momo_number: profile.momo_number ?? "",
  };
  return PROFILE_FIELDS.filter((f) => {
    const v = value[f.key]?.trim() ?? "";
    if (!v) return true;
    if (f.key === "gender" && !["male", "female", "other"].includes(v)) return true;
    return false;
  }).map((f) => f.label);
}

export function isStepDone(step: { status?: string; done?: boolean }): boolean {
  if (step.status) return step.status === "approved";
  return !!step.done;
}

function latestDocs(documents: DocumentInput[]): Map<string, DocumentInput> {
  const map = new Map<string, DocumentInput>();
  for (const doc of documents) {
    if (doc.status === "superseded") continue;
    map.set(doc.document_type, doc);
  }
  return map;
}

function docView(type: string, doc: DocumentInput | undefined): OnboardingDocument {
  const rejected = doc?.status === "rejected" || doc?.status === "expired" || doc?.status === "suspended";
  const status = !doc ? "not_started" : rejected ? "rejected" : doc.status === "approved" || doc.status === "pending" ? doc.status : "not_started";
  const reason = status === "rejected" ? (doc?.notes || "Please upload this again.") : "";
  return {
    document_type: type,
    label: DOC_LABEL[type] ?? type,
    status,
    reason,
    needs_expiry: EXPIRY_DOCUMENTS.has(type),
    expiry_date: doc?.expiry_date ?? null,
    document_id: doc?.id ?? null,
    notes: reason,
    uploaded_at: doc?.uploaded_at ?? null,
  };
}

function requiredTypes(qualifications: QualificationInput[]): string[] {
  const applied = qualifications.filter((q) => q.status && q.status !== "not_applied");
  if (!applied.length) return [...ACCOUNT_DOCUMENTS];
  const types: string[] = [];
  for (const q of applied) {
    for (const type of SERVICE_DOCUMENTS[q.service] ?? ACCOUNT_DOCUMENTS) {
      if (!types.includes(type)) types.push(type);
    }
  }
  return types;
}

function documentsStep(rows: OnboardingDocument[]): { status: StepStatus; reason: string; code: string } {
  if (rows.every((d) => d.status === "approved")) return { status: "approved", reason: "", code: "" };
  const rejected = rows.filter((d) => d.status === "rejected");
  if (rejected.length) {
    const reason = rejected.map((d) => `${d.label}: ${d.reason || "rejected"}`).join(" ");
    return { status: "rejected", reason, code: "documents_rejected" };
  }
  if (rows.some((d) => d.status === "not_started")) {
    const missing = rows.filter((d) => d.status === "not_started").map((d) => d.label);
    return { status: "not_started", reason: `Still needed: ${missing.join(", ")}.`, code: "documents_incomplete" };
  }
  return { status: "pending", reason: "Your documents are uploaded and waiting for review.", code: "documents_pending" };
}

function verifiedStep(status: string, rejection: string): { status: StepStatus; reason: string; code: string } {
  if (status === "verified" || status === "approved") return { status: "approved", reason: "", code: "" };
  if (status === "under_review") return { status: "pending", reason: "Our team is checking your details. This usually takes 1–2 working days.", code: "not_verified" };
  if (status === "rejected" || status === "suspended") {
    return { status: "rejected", reason: rejection || (status === "suspended" ? "Your account is paused. Please contact support." : "Please fix the items below and submit again."), code: "not_verified" };
  }
  return { status: "not_started", reason: "", code: "not_verified" };
}

function serviceStep(services: OnboardingService[]): { status: StepStatus; reason: string; code: string } {
  if (services.some((s) => s.qualification_status === "approved")) return { status: "approved", reason: "", code: "" };
  const rejected = services.filter((s) => s.status === "rejected");
  if (rejected.length && !services.some((s) => s.qualification_status === "pending")) {
    return { status: "rejected", reason: rejected.map((s) => s.reason || `${s.name} was not approved.`).join(" "), code: "service_not_approved" };
  }
  if (services.some((s) => s.qualification_status === "pending")) {
    return { status: "pending", reason: "A service application is waiting for approval. You can't receive those trips until it is approved.", code: "service_not_approved" };
  }
  return { status: "not_started", reason: "Apply for Okada, Parcel, or Waste. You can't go online until one service is approved.", code: "service_not_approved" };
}

function step(partial: Omit<OnboardingStep, "done" | "reason"> & { reason?: string }): OnboardingStep {
  const status = partial.status;
  return { ...partial, reason: partial.reason ?? "", done: status === "approved" };
}

export function buildOnboarding(input: OnboardingInput): Onboarding {
  const missing = missingProfileFields(input.profile);
  const profileStatus: StepStatus = missing.length ? "not_started" : "approved";
  const docs = latestDocs(input.documents);
  const required = requiredTypes(input.qualifications).map((type) => docView(type, docs.get(type)));
  const doc = documentsStep(required);
  const verified = verifiedStep(input.verification_status, input.rejection_reason ?? "");
  const services = serviceCards(input);
  const service = serviceStep(services);
  const payoutOk = !!(input.profile.momo_network?.trim() && input.profile.momo_number?.trim() && input.profile.momo_account_name?.trim());
  const emergencyOk = !!(input.profile.emergency_contact_name?.trim() && input.profile.emergency_contact_phone?.trim());
  const deposit = input.required_deposit || "50.00";
  const depositReason = input.wallet_eligible ? "" : `Deposit at least GHS ${deposit} to start receiving jobs.`;

  const steps: OnboardingStep[] = [
    step({
      key: "profile",
      title: "Complete your profile",
      status: profileStatus,
      reason: missing.length ? `Still needed: ${missing.map((f) => f.replace(/_/g, " ")).join(", ")}.` : "",
      action: "complete_profile",
      missing_fields: missing,
    }),
    step({ key: "documents", title: "Upload your documents", status: doc.status, reason: doc.reason, action: "upload_documents" }),
    step({
      key: "verified",
      title: "Get verified",
      status: verified.status,
      reason: verified.reason,
      action: "complete_verification",
      verification_status: input.verification_status,
    }),
    step({ key: "service", title: "Get approved for a service", status: service.status, reason: service.reason, action: "apply_for_service" }),
    step({
      key: "payout",
      title: "Set up mobile money payout",
      status: payoutOk ? "approved" : "not_started",
      reason: payoutOk ? "" : "Add your MoMo network, number, and the name on the account.",
      action: "set_up_payout",
    }),
    step({
      key: "emergency",
      title: "Add an emergency contact",
      status: emergencyOk ? "approved" : "not_started",
      reason: emergencyOk ? "" : "Add someone we can call if you need help on a trip.",
      action: "add_emergency_contact",
    }),
    step({
      key: "deposit",
      title: "Top up your wallet to receive trips",
      status: input.wallet_eligible ? "approved" : "not_started",
      reason: depositReason,
      action: "top_up_wallet",
      required_amount: deposit,
      issues: input.wallet_eligible ? [] : input.wallet_issues?.length ? input.wallet_issues : ["deposit_required"],
    }),
  ];

  const codes: Record<string, string> = {
    profile: "profile_incomplete",
    documents: doc.code,
    verified: verified.code,
    service: service.code,
    payout: "payout_missing",
    emergency: "emergency_contact_missing",
    deposit: input.wallet_issues?.includes("balance_below_minimum") ? "balance_below_minimum" : input.wallet_issues?.[0] || "deposit_required",
  };
  const messages: Record<string, string> = {
    profile_incomplete: "Complete your profile before you can receive trips.",
    documents_incomplete: "Upload the documents for your service before you can receive trips.",
    documents_pending: "Your documents are still being reviewed, so you can't receive trips yet.",
    documents_rejected: doc.reason || "A document was rejected. Upload it again before you can receive trips.",
    not_verified: verified.reason || "Your account is not verified yet, so you can't go online.",
    service_not_approved: service.reason || "You are not approved for a service, so you can't go online or receive trips.",
    payout_missing: "Set up mobile money payout before you can receive trips.",
    emergency_contact_missing: "Add an emergency contact before you can receive trips.",
    deposit_required: depositReason,
    balance_below_minimum: depositReason || "Your wallet is below the minimum deposit.",
  };
  const blockers: OnboardingBlocker[] = [];
  for (const st of steps) {
    if (st.status === "approved") continue;
    const code = codes[st.key] || "profile_incomplete";
    blockers.push({ code, message: st.reason || messages[code] || st.title, action: st.action });
  }
  const completed = steps.filter((s) => s.status === "approved").length;
  const next = steps.find((s) => s.status !== "approved") ?? null;
  return {
    steps,
    services,
    blockers,
    completed,
    total: steps.length,
    percent: Math.round((completed / steps.length) * 100),
    next_step: next,
  };
}

export function serviceCards(input: Pick<OnboardingInput, "documents" | "qualifications">): OnboardingService[] {
  const docs = latestDocs(input.documents);
  return SERVICES.map((service) => {
    const qual = input.qualifications.find((q) => q.service === service);
    const qualification_status = qual?.status || "not_applied";
    const rejected = qualification_status === "rejected" || qualification_status === "suspended" || qualification_status === "expired";
    const status: StepStatus = qualification_status === "approved" ? "approved" : qualification_status === "pending" ? "pending" : rejected ? "rejected" : "not_started";
    const reason = rejected ? qual?.rejected_reason || qual?.notes || defaultServiceReason(service, qualification_status) : "";
    return {
      service,
      name: SERVICE_NAME[service] ?? service,
      status,
      qualification_status,
      reason,
      qualification_id: qual?.id ?? null,
      documents: (SERVICE_DOCUMENTS[service] ?? []).map((type) => docView(type, docs.get(type))),
    };
  });
}

function defaultServiceReason(service: string, status: string): string {
  const name = SERVICE_NAME[service] ?? service;
  if (status === "suspended") return `${name} is suspended, so you can't receive those trips.`;
  if (status === "expired") return tr("Your {name} approval has expired. Submit it again to receive those trips.", { name: tr(name) });
  return tr("{name} was not approved, so you can't receive those trips.", { name: tr(name) });
}

export function serviceTripReason(service: OnboardingService): string {
  const name = service.name;
  if (service.qualification_status === "approved") return "";
  if (service.qualification_status === "pending") return tr("{name} is waiting for approval, so you won't receive {name} trips yet.", { name: tr(name) });
  if (service.qualification_status === "not_applied" || service.status === "not_started") return tr("You have not applied for {name}, so you won't receive those trips.", { name: tr(name) });
  return service.reason || tr("{name} is not approved, so you can't receive those trips.", { name: tr(name) });
}

function blankDocument(type: string): OnboardingDocument {
  return {
    document_type: type,
    label: DOC_LABEL[type] ?? type,
    status: "not_started",
    reason: "",
    needs_expiry: EXPIRY_DOCUMENTS.has(type),
    expiry_date: null,
    document_id: null,
    notes: "",
  };
}

function asDocument(raw: Partial<OnboardingDocument> & { document_type?: string }): OnboardingDocument | null {
  const type = raw.document_type;
  if (!type) return null;
  return {
    ...blankDocument(type),
    label: raw.label || DOC_LABEL[type] || type,
    status: raw.status || "not_started",
    reason: raw.reason || raw.notes || "",
    needs_expiry: raw.needs_expiry ?? EXPIRY_DOCUMENTS.has(type),
    expiry_date: raw.expiry_date ?? null,
    document_id: raw.document_id ?? null,
    notes: raw.notes || raw.reason || "",
    uploaded_at: raw.uploaded_at ?? null,
  };
}

/** Rows to render on the upload screen. An empty `services` list still returns the account documents. */
export function uploadDocumentGroups(
  services: Array<Partial<OnboardingService>> | null | undefined,
  serviceFilter?: string | null,
  uploads?: Array<{ id?: number; document_type?: string; status?: string; notes?: string; expiry_date?: string | null; uploaded_at?: string | null }> | null,
): OnboardingService[] {
  const list = Array.isArray(services) ? services : [];
  const picked = serviceFilter ? list.filter((s) => s.service === serviceFilter) : list;
  const withDocs = picked
    .map((svc) => {
      const documents = (svc.documents ?? []).map(asDocument).filter((d): d is OnboardingDocument => !!d);
      if (!documents.length) return null;
      const service = svc.service || "account";
      return {
        service,
        name: svc.name || SERVICE_NAME[service] || "Documents",
        status: svc.status || "not_started",
        qualification_status: svc.qualification_status || "not_applied",
        reason: svc.reason || "",
        qualification_id: svc.qualification_id ?? null,
        documents,
      } satisfies OnboardingService;
    })
    .filter((svc): svc is OnboardingService => !!svc);
  if (withDocs.length) return withDocs;

  const known = new Map<string, OnboardingDocument>();
  for (const svc of list) {
    for (const raw of svc.documents ?? []) {
      const doc = asDocument(raw);
      if (doc) known.set(doc.document_type, doc);
    }
  }
  for (const raw of uploads ?? []) {
    const doc = asDocument({ ...raw, document_id: raw.id ?? null });
    if (doc) known.set(doc.document_type, doc);
  }
  const types = serviceFilter && SERVICE_DOCUMENTS[serviceFilter] ? [...SERVICE_DOCUMENTS[serviceFilter]] : [...ACCOUNT_DOCUMENTS];
  const service = serviceFilter || "account";
  return [{
    service,
    name: serviceFilter ? SERVICE_NAME[serviceFilter] || "Documents" : "Documents for your account",
    status: "not_started",
    qualification_status: "not_applied",
    reason: "",
    qualification_id: null,
    documents: types.map((type) => known.get(type) ?? blankDocument(type)),
  }];
}

export function documentsReadyForReview(services: OnboardingService[], qualifications: { service: string; status: string }[]): boolean {
  const applied = qualifications.filter((q) => q.status && q.status !== "not_applied");
  const types = applied.length ? [...new Set(applied.flatMap((q) => SERVICE_DOCUMENTS[q.service] ?? []))] : [...ACCOUNT_DOCUMENTS];
  const byType = new Map<string, string>();
  for (const svc of services) for (const doc of svc.documents ?? []) if (doc?.document_type && !byType.has(doc.document_type)) byType.set(doc.document_type, doc.status);
  return types.every((type) => {
    const status = byType.get(type);
    return status === "pending" || status === "approved";
  });
}
