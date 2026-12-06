// Maps the backend's stable readiness/onboarding action codes to app screens.
export const ACTION_HREF: Record<string, string> = {
  complete_profile: "/rider/profile",
  add_emergency_contact: "/rider/profile#emergency",
  upload_documents: "/rider/onboarding?step=documents",
  complete_verification: "/rider/onboarding?step=verified",
  apply_for_service: "/rider/onboarding?step=service",
  renew_document: "/rider/onboarding?step=documents",
  set_up_payout: "/rider/wallet?setup=1",
  top_up_wallet: "/rider/wallet?deposit=1",
  contact_support: "/support",
  finish_trip: "/rider",
};

export const ACTION_LABEL: Record<string, string> = {
  complete_profile: "Complete profile",
  add_emergency_contact: "Add contact",
  upload_documents: "Upload",
  complete_verification: "See status",
  apply_for_service: "Choose service",
  renew_document: "Renew",
  set_up_payout: "Set up",
  top_up_wallet: "Top up",
  contact_support: "Get help",
  finish_trip: "Open trip",
};

/** Go-online and accept errors use these codes. `no_qualification` is the older name for a missing service approval. */
export const CODE_ACTION: Record<string, string> = {
  profile_incomplete: "complete_profile",
  documents_incomplete: "upload_documents",
  documents_pending: "complete_verification",
  documents_rejected: "upload_documents",
  not_verified: "complete_verification",
  not_submittable: "complete_verification",
  service_not_approved: "apply_for_service",
  no_qualification: "apply_for_service",
  payout_missing: "set_up_payout",
  emergency_contact_missing: "add_emergency_contact",
  deposit_required: "top_up_wallet",
  balance_below_minimum: "top_up_wallet",
  cash_fee_not_covered: "top_up_wallet",
  wallet_inactive: "top_up_wallet",
  wallet_frozen: "contact_support",
  deposit_released: "top_up_wallet",
  no_wallet: "top_up_wallet",
  selfie_required: "complete_verification",
};

export function actionForCode(code: string): string {
  return CODE_ACTION[code] || "";
}
