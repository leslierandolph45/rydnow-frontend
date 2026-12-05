// Maps the backend's stable readiness/onboarding action codes to app screens.
export const ACTION_HREF: Record<string, string> = {
  complete_profile: "/rider/profile",
  add_emergency_contact: "/rider/profile#emergency",
  upload_documents: "/rider/onboarding",
  complete_verification: "/rider/onboarding",
  apply_for_service: "/rider/onboarding",
  renew_document: "/rider/onboarding",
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
  apply_for_service: "Apply",
  renew_document: "Renew",
  set_up_payout: "Set up",
  top_up_wallet: "Top up",
  contact_support: "Get help",
  finish_trip: "Open trip",
};
