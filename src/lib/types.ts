// Response shapes of the Rydnow Django API (see /workspace/rydnow/API.md).
export type Role = "customer" | "rider" | "staff" | "user";
export type ServiceKey = "okada" | "parcel" | "waste-bin";
export type PaymentMethod = "cash" | "momo" | "card" | "wallet";
export type BookingStatus = "draft" | "pending" | "scheduled" | "accepted" | "en-route" | "arrived" | "collected" | "completed" | "cancelled" | "failed";

export type AccountRole = "customer" | "rider" | "staff";
export type Tokens = { access: string; refresh: string; role: Role; roles?: AccountRole[] };
export type Me = {
  id: number;
  phone: string;
  is_staff: boolean;
  roles?: AccountRole[];
  customer_profile: { full_name: string; phone: string; email: string } | null;
  rider_profile: { id: string; rider_code: string; full_name: string; phone: string; verification_status: string; is_online: boolean; is_verified: boolean } | null;
};
export type AccountCapabilities = {
  has_customer_account?: boolean;
  has_rider_account?: boolean;
  available_roles?: ("customer" | "rider")[];
  account_type?: "customer" | "rider" | "both" | "staff" | "user";
};
export type AuthResponse = Tokens & AccountCapabilities & {
  user: Me & AccountCapabilities;
  active_role?: string;
  effective_user_type?: string;
  login_mode?: "customer" | "rider" | null;
  login_notice?: { code: string; requested_role: string; detail: string } | null; promo_code_result?: { code: string | null; kind: string; applied: boolean; message: string } };

export type AppConfig = {
  currency: string;
  services: { key: ServiceKey; label: string; availability: string; bookable: boolean; pricing: "fixed" | "base_plus_per_km"; fare: { base_fare: string; per_km: string; minimum_fare: string; is_placeholder: boolean; per_stop_fee?: string; max_stops?: number; stops?: StopSettings } | null }[];
  waste_price_items: WasteItem[];
  payment_methods: PaymentMethod[];
  momo_networks: { key: string; label: string }[];
  card_brands: string[];
  card_fee: { bearer: string; pct: string; fixed: string };
  card_save_charge_amount: string;
  cancellation: { fee: string; free_window_minutes: number };
  quote_ttl_seconds: number;
  rider: { min_job_deposit: string; offer_ttl_seconds: number; instant_payout_threshold: string; max_withdrawals_per_day: number; selfie_check_hours: number };
  languages: { code: string; label: string }[];
  support_categories: { key: string; label: string }[];
};
export type WasteItem = { code: string; kind: "bin" | "pickup" | "subscription"; waste_type: string; bin_size: string; frequency: string; label: string; price: string; unit: string; is_placeholder: boolean };

export type Point = { address: string; lat: number | null; lng: number | null; ghana_post_gps?: string; landmark?: string; directions?: string };
export type FareLine = { key: string; label: string; amount: string };
/** An intermediate stop the customer adds between pickup and drop-off (okada and parcel). */
export type StopInput = Point & { contact_name?: string; contact_phone?: string; note?: string };
export type StopWaiting = {
  order: number;
  arrived_at: string | null;
  departed_at: string | null;
  waited_seconds: number;
  billable_minutes: number;
  fee: string;
  running: boolean;
};

export type WaitingSummary = {
  stops: StopWaiting[];
  pickup: { arrived_at: string; started_at: string | null; billable_minutes: number; fee: string; running: boolean } | null;
  total: string;
};

export type StopSettings = {
  enabled: boolean;
  per_stop_fee: string;
  free_wait_minutes: number;
  wait_per_minute: string;
  wait_cap: string;
  max_stops: number;
  pickup_wait_enabled?: boolean;
  pickup_free_minutes?: number;
  pickup_per_minute?: string;
  pickup_cap?: string;
};

export type StopRequest = {
  id: number;
  status: "pending" | "accepted" | "declined" | "cancelled";
  stops: { address: string; lat: number; lng: number; note?: string; contact_name?: string; contact_phone?: string }[];
  quote: Record<string, unknown> & { new_total?: string; current_total?: string; difference?: string };
  decline_reason?: string;
  created_at: string;
  decided_at?: string | null;
};

export type StopChangeQuote = {
  currency: string;
  current_total: string;
  base_fare: string;
  timing_adjustment: string;
  stop_count: number;
  added_stops: number;
  per_stop_fee: string;
  stop_fee: string;
  discount_amount: string;
  new_total: string;
  difference: string;
  estimated_distance_km: string;
  lines: { key: string; label: string; amount: string }[];
};

export type BookingStop = {
  order: number;
  address: string;
  lat: number | null;
  lng: number | null;
  landmark: string;
  note: string;
  contact_name: string;
  contact_phone: string;
  status: "pending" | "arrived" | "done" | "skipped";
  arrived_at: string | null;
  completed_at: string | null;
  departed_at?: string | null;
  skipped_at?: string | null;
  skip_reason?: string;
  added_mid_trip?: boolean;
  waiting?: StopWaiting | null;
  needs_pin: boolean;
  handover_pin?: string;
};
export type FareBreakdown = {
  currency: string;
  lines: FareLine[];
  total: string;
  tip: string;
  amount_due: string;
  card_fee: FareLine;
  amount_due_by_card: string;
};
export type Quote = {
  quote_token: string;
  expires_in_seconds: number;
  currency: string;
  service_type: ServiceKey;
  base_fare: string;
  timing_label: string;
  timing_adjustment: string;
  stop_count?: number;
  per_stop_fee?: string;
  stop_fee?: string;
  subtotal: string;
  discount_amount: string;
  promo_code: string;
  total_fare: string;
  estimated_distance_km: string;
  estimated_duration_minutes: number | null;
  pricing_source: { type?: string; is_placeholder?: boolean; [k: string]: unknown };
  pickup: Point;
  destination: Point | null;
  stops?: StopInput[];
  scheduled_for: string | null;
  fare_breakdown: FareBreakdown;
};
export type QuoteRequest = {
  service_type: ServiceKey;
  pickup: Point;
  destination?: Point;
  stops?: StopInput[];
  scheduled_for?: string | null;
  promo_code?: string;
  details?: Record<string, unknown>;
};

/** Service keys on POST /api/pricing/quote/. The app's waste service is "waste-bin". */
export type PricingService = "okada" | "parcel" | "waste";
export type PriceQuoteRequest = {
  service_type: PricingService;
  pickup: { lat: number; lng: number; address?: string };
  /** Rides and parcels. Waste quotes omit this — price uses the pickup only. */
  dropoff?: { lat: number; lng: number };
  weight_kg?: number;
  bags?: number;
  waste_description?: string;
  waste_category?: string;
  promo_code?: string;
  /** Waste: key of an active bin size from GET /pricing/waste-bins/. */
  bin_size?: string;
  /** Waste: 1 to 20. */
  bin_count?: number;
  /** Intermediate stops, priced on the route pickup -> stops -> drop-off plus the per-stop fee. */
  stops?: { lat: number; lng: number; address?: string; contact_name?: string; contact_phone?: string; note?: string }[];
};
export type AppliedMultiplier = { name: string; value: string };
export type PriceBreakdown = {
  base_fare: string;
  distance_km: string;
  distance_charge: string;
  duration_min: string;
  time_charge: string;
  item_charge: string;
  subtotal: string;
  multiplier: string;
  multipliers_applied: AppliedMultiplier[];
  minimum_applied: boolean;
  /** Routing source for distance and duration: google, osrm, or haversine. */
  source?: string;
  stop_count?: number;
  per_stop_fee?: string;
  stop_fee?: string;
};
export type PriceQuote = {
  quote_id: string;
  service_type: PricingService;
  currency: "GHS";
  total: string;
  breakdown: PriceBreakdown;
  expires_at: string;
  /** Echoed by the waste quote. Omitted for rides and parcels. */
  waste_category?: string;
  waste_description?: string;
  bin_count?: number;
  bin_size?: string;
};

export type RiderInfo = { first_name: string; rider_code: string; plate_number: string; bike: string; rating: number | null; completed_trips: number; photo_url: string | null } & import("@/components/RatingBadge").RatingMeta;
export type Tracking = {
  reference: string;
  status: BookingStatus;
  status_message: string;
  pickup: Point;
  destination: Point | null;
  rider: ({ first_name: string; rating: string | null; lat: number | null; lng: number | null; location_updated_at: string | null; distance_km: number | null; eta_minutes: number | null } & import("@/components/RatingBadge").RatingMeta) | null;
};
export type Booking = {
  id: string;
  reference: string;
  service_type: ServiceKey;
  status: BookingStatus;
  status_message: string;
  payment_method: PaymentMethod | string;
  payment_status: string;
  pickup: Point;
  destination: Point | null;
  stops: BookingStop[];
  scheduled_for: string | null;
  recipient_name: string;
  passenger_name?: string;
  notes: string;
  details: Record<string, unknown>;
  currency: string;
  base_fare: string | null;
  timing_adjustment: string;
  stop_fee?: string;
  discount_amount: string;
  total_fare: string | null;
  tip_amount: string;
  fare_breakdown: FareBreakdown | null;
  cancellation_fee: string;
  free_cancellation_until: string | null;
  rider_id: number | null;
  customer_id: number;
  share_path: string | null;
  tracking: Tracking;
  customer_rating: number | null;
  rider_rating: number | null;
  created_at: string;
  completed_at?: string | null;
  cancellation_reason?: string;
  failure_reason?: string;
  trip_started?: boolean;
  handover_verified?: boolean;
  estimated_distance_km?: number | null;
  estimated_duration_minutes?: number | null;
  rider_earnings?: string | null;
  platform_fee?: string | null;
  commission_rate?: string | null;
  rider_info?: RiderInfo | null;
  customer_info?: ({ first_name: string; rating: number | null } & import("@/components/RatingBadge").RatingMeta) | null;
  start_pin?: string;
  handover_pin?: string;
  promo_code?: string;
  waste_description?: string;
  waste_category?: string;
  /** Waste: bins and bin size key, when the server sends them. */
  bin_count?: number | null;
  bin_size?: string;
  loading_proof?: WasteProof | null;
  /** Set once the trip's disposal proof is accepted. */
  disposal?: { at: string | null; latitude: number; longitude: number; site_name?: string | null; photo_url: string } | null;
  disposal_proof?: WasteProof | null;
  disposal_proofs?: WasteProof[];
  disposed_at?: string | null;
  waste_trip_id?: number | string | null;
  trip_status?: string | null;
  waiting_fee?: string;
  waiting?: WaitingSummary;
  stop_settings?: StopSettings;
  stop_request?: StopRequest | null;
  last_stop_request?: StopRequest | null;
  gift_applied?: string;
  gift_status?: "held" | "spent" | "released" | "refunded" | null;
  gift_returned?: string;
  amount_to_pay?: string;
};

export type GiftLot = { amount: string; kind: string; campaign: string; expires_at: string | null; min_trip_fare: string | null };
export type GiftSummary = {
  gift_balance: string;
  gift_held: string;
  gift_total: string;
  lots: GiftLot[];
  currency: string;
  purchase: { presets: string[]; min: string; max: string };
  applicable_to_fare?: string;
};
export type GiftPurchase = {
  id: number;
  reference: string;
  amount: string;
  status: "pending" | "issued" | "failed" | "refunded";
  recipient_name: string;
  message: string;
  created_at: string | null;
  issued_at: string | null;
  card_status?: string;
  last4?: string;
  expires_at?: string | null;
  redeemed_at?: string | null;
  code?: string;
};
export type GiftPurchaseStart = { purchase: GiftPurchase; payment: PaymentIntent };
export type GiftLedgerRow = { id: number; type: string; amount: string; balance_after: string; reference: string; note: string; created_at: string };

/** GPS photo of waste loaded onto the tricycle, or dumped at disposal. */
export type WasteProof = {
  id: number | string;
  latitude: number;
  longitude: number;
  accuracy_m: number | null;
  captured_at: string | null;
  created_at: string;
  photo_url: string;
  flags: string[];
  distance_to_nearest_pickup_m?: number | null;
  matched_site?: string | null;
  distance_to_site_m?: number | null;
  status?: string;
  is_primary?: boolean;
  site_name?: string | null;
};
export type WasteTripJob = {
  id: string;
  reference: string;
  status: string;
  status_message?: string;
  waste_description: string;
  waste_category?: string;
  pickup?: { address?: string; lat?: number | null; lng?: number | null };
  pickup_address?: string;
  loading_proof?: WasteProof | null;
  distance_to_disposal_m?: number | null;
};
export type WasteTrip = {
  id: number | string;
  status: string;
  can_accept_jobs?: boolean;
  locked?: boolean;
  message?: string;
  result?: string | null;
  started_at: string | null;
  full_at: string | null;
  completed_at: string | null;
  offers_paused?: boolean;
  review_note?: string;
  matched_site?: { id?: number; name?: string } | string | null;
  jobs: WasteTripJob[];
  disposal_proof?: WasteProof | null;
  disposal_proofs?: WasteProof[];
};

export type PaymentIntent = {
  reference: string;
  amount: string;
  currency: string;
  status: string;
  provider: string;
  network: string;
  channel: "card" | "momo";
  display_text: string;
  authorization_url: string;
  access_code: string;
  provider_status?: string;
  settled?: boolean;
  failure_reason?: string;
  processing_fee?: string;
  charge_amount?: string;
  total_charged?: string;
  line_items?: FareLine[];
  next_action?: { type: string; reference: string; display_text?: string; authorization_url?: string; ussd_code?: string };
};
export type Receipt = {
  reference: string;
  status: string;
  payment_status: string;
  payment_method: string;
  total_fare: string | null;
  rider_earnings: string | null;
  platform_fee: string | null;
  commission_rate?: string | null;
  rider_wallet?: { balance: string; required_deposit: string; job_eligible: boolean; issues: string[]; shortfall: string };
  fare_breakdown: FareBreakdown | null;
  payment?: { reference: string; amount: string; processing_fee: string; charged_amount: string; method: string; status: string };
};

export type SavedCard = { id: number; brand: string; card_type: string; last4: string; exp_month: string; exp_year: string; bank: string; reusable: boolean; is_default: boolean };
export type CustomerWallet = { balance: string; withdrawable_balance: string; bonus_credit: string; currency: string };
export type WalletTx = { id: number; reference: string; type: string; amount: string; balance_after: string; description: string; created_at: string; direction?: string; status?: string; booking_ref?: string };

export type Landmark = { id: number; name: string; address: string; landmark: string; directions: string; ghana_post_gps: string; lat: number; lng: number; is_default: boolean; created_at?: string };
export type PlaceResult = {
  source: "saved" | "landmark" | "google" | "osm";
  id: number | string;
  name: string;
  address: string;
  landmark: string;
  directions: string;
  ghana_post_gps: string;
  lat: number | null;
  lng: number | null;
  secondary?: string;
};
export type GeoPlace = { source: "google" | "osm"; id: string; address: string; lat: number; lng: number };
export type GeoAutocompleteResponse = { available: boolean; results: PlaceResult[] };
export type GeoPlaceResponse = { available: boolean; place: GeoPlace | null };
export type GeoReverseResponse = { available: boolean; name: string; address: string; area: string };
export type EmergencyContact = { id: number; name: string; phone: string; relationship: string; is_primary: boolean };
export type Recurring = {
  id: number;
  service_type: ServiceKey;
  status: string;
  frequency: string;
  weekdays: string;
  day_of_month: number | null;
  pickup_time: string | null;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  pickup_landmark: string;
  destination_address: string;
  destination_lat: number | null;
  destination_lng: number | null;
  passenger_name: string;
  passenger_phone: string;
  notes: string;
  payment_method: string;
  next_booking_date: string | null;
  end_date: string | null;
  skipped_dates: string[];
};
export type Referral = { id: number; referrer: number; referee: number; referrer_kind: string; status: string; referrer_bonus: string; referee_bonus: string; rewarded_at: string | null; created_at: string };
export type ReferralsMine = { made: Referral[]; received: Referral[]; my_code: string; referrer_bonus: string; referee_bonus: string };
export type Business = { id: number; account_number: string; business_name: string; contact_person: string; email: string; phone_number: string; address: string; city: string; status: string; tier: string; billing_mode: string; billing_email: string; payment_terms_days: number; credit_limit: string; outstanding: string };
export type Invoice = { id: number; number: string; business: number; year: number; month: number; status: string; currency: string; subtotal: string; tax: string; total: string; amount_paid: string; balance_due: string; issued_at: string | null; due_at: string | null; paid_at: string | null; lines: { id: number; kind: string; description: string; quantity: string; unit_price: string; amount: string }[] };
export type WasteSite = { id: number; business: number | null; customer: number | null; name: string; address_line: string; city: string; landmark: string; digital_address: string; latitude: number | null; longitude: number | null; is_multi_unit: boolean; notes: string; units: { id: number; label: string; contact_name: string; contact_phone: string; notes: string }[] };
export type Ticket = { id: number; reference: string; category: string; subject: string; status: string; sla_due_at: string | null; assigned_to: number | null; refund: number | null; resolution: string; created_at: string; messages?: { id: number; author: number; body: string; created_at: string }[] };
export type Notice = { id: number; title: string; body: string; category: string; event_key: string; is_read: boolean; read_at: string | null; created_at: string };
export type NoticeList = { results: Notice[]; unread_count: number; count?: number };
export type Prefs = { marketing_email: boolean; marketing_sms: boolean; marketing_push: boolean; whatsapp_opt_in: boolean; unsubscribed_at: string | null };
export type ChatMsg = { id: number; sender: number; body: string; is_hidden?: boolean; created_at: string };
export type ShareLink = { share_url: string; token: string; signed_token: string; expires_at: string };
export type SOS = { id: number; booking: string; reference: string; role: string; status: string; created_at: string };
export type PublicTrack = { reference?: string; status: string; service_type?: string; rider?: { first_name?: string; lat?: number | null; lng?: number | null; eta_minutes?: number | null } | null; pickup_area?: string; destination_area?: string; [k: string]: unknown };

export type CustomerProfile = { role: "customer"; full_name: string; phone: string; email: string; preferred_language: string; referral_code: string | null; photo_url: string | null; total_bookings: number; rating_average: number | null; outstanding_fees: string } & import("@/components/RatingBadge").RatingMeta;
export type RiderProfile = {
  role: "rider";
  id: string;
  rider_code: string;
  phone: string;
  full_name: string;
  preferred_language: string;
  date_of_birth: string | null;
  gender: string;
  ghana_card_number: string;
  city: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relationship: string;
  motorbike_model: string;
  motorbike_plate_number: string;
  motorbike_color: string;
  motorbike_year: number | null;
  license_number: string;
  license_expiry_date: string | null;
  photo_url: string | null;
  momo_network: string;
  momo_number_masked: string;
  momo_account_name: string;
  profile_missing_fields: string[];
  profile_completion: number;
};

export type StepStatus = "not_started" | "pending" | "approved" | "rejected";
export type OnboardingStep = {
  key: string;
  title: string;
  status: StepStatus | string;
  done: boolean;
  reason: string;
  action: string;
  missing_fields?: string[];
  verification_status?: string;
  required_amount?: string;
  issues?: string[];
};
export type OnboardingDocument = {
  document_type: string;
  label: string;
  status: string;
  reason: string;
  needs_expiry: boolean;
  expiry_date: string | null;
  document_id: number | null;
  notes?: string;
  uploaded_at?: string | null;
};
export type OnboardingService = {
  service: string;
  name: string;
  status: string;
  qualification_status: string;
  reason: string;
  qualification_id: number | null;
  documents: OnboardingDocument[];
};
export type OnboardingBlocker = { code: string; message: string; action?: string };
export type Onboarding = {
  steps: OnboardingStep[];
  services: OnboardingService[];
  blockers: OnboardingBlocker[];
  completed: number;
  total: number;
  percent: number;
  next_step: (OnboardingStep & { key: string }) | null;
};
export type Blocker = { code: string; message: string; action: string };
export type RiderStatus = {
  verification_status: string;
  rejection_reason: string;
  is_online: boolean;
  online_since: string | null;
  approved_services: string[];
  readiness: { can_go_online: boolean; ready: boolean; blockers: Blocker[]; warnings: Blocker[] };
  selfie_required: boolean;
  wallet: { balance: string; eligible: boolean; issues: string[]; required_deposit: string };
  onboarding: Onboarding;
  stats: { rating_average: number | null; rating_count: number; completed_trips: number; acceptance_rate: number | null } & import("@/components/RatingBadge").RatingMeta;
  tier: { code: string; label: string };
  platform_fee_pct?: string;
};
export type ServiceQualification = { id: number; status: string; notes: string; rejected_reason?: string };
export type Requirements = {
  services: { service: string; name: string; qualification: ServiceQualification | null; documents: OnboardingDocument[] }[];
  document_types: { key: string; label: string }[];
};
export type RiderDoc = { id: number; document_type: string; file: string; document_number: string; expiry_date: string | null; status: string; notes: string; uploaded_at: string; reviewed_at?: string | null; reviewed_by?: { id: number; name: string } | null };
export type Qualification = {
  id: number;
  service: string;
  status: string;
  notes: string;
  rejected_reason: string;
  reviewed_at: string | null;
  reviewed_by: { id: number; name: string } | null;
  approved_at: string | null;
  approved_by: { id: number; name: string } | null;
  submitted_at: string | null;
  created_at: string;
};
export type Offer = {
  id: number;
  booking_id: string;
  reference: string;
  service_type: ServiceKey;
  pickup: string;
  destination: string;
  distance_km: string | null;
  expires_at: string;
  fare: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  destination_lat: number | null;
  destination_lng: number | null;
  pickup_landmark: string;
  payment_method: string;
  estimated_distance_km: number | null;
  details: Record<string, unknown>;
  stops?: { order: number; address: string; lat: number | null; lng: number | null; landmark: string }[];
  seconds_left: number;
  /** Waste offers: bins and bin size key (top-level on the offer). */
  bin_count?: number | null;
  bin_size?: string;
};
export type RiderWalletSummary = {
  balance: string;
  held_balance: string;
  withdrawable: string;
  currency: string;
  required_deposit: string;
  deposit_shortfall: string;
  job_eligible: boolean;
  issues: string[];
  payout_account: string;
  payout_account_last4?: string;
  payout_recipient_status?: "" | "pending" | "active" | "failed";
  payout_recipient_error?: string;
  is_frozen: boolean;
  instant_payout_threshold: string;
  min_withdrawal: string;
  max_withdrawal: string;
  daily_withdrawal_limit: string;
  max_withdrawals_per_day: number | null;
  security_cooldown_hours: number | null;
  deposit_hold_hours: number | null;
  payout_method: string;
  payout_provider: string;
  payout_account_name: string;
};
export type RiderPayoutAccount = Pick<RiderWalletSummary, "payout_account" | "payout_account_last4" | "payout_recipient_status" | "payout_recipient_error" | "payout_provider" | "payout_account_name">;
export type Withdrawal = { id: number; reference: string; amount: string; fee: string; net_amount: string; status: string; method: string; account_name: string; account_number: string; requested_at: string; processed_at: string | null; failure_reason: string };
export type Earnings = { period: string; start: string; end: string; trips: number; gross_earnings: string; bonuses: string; commission: string; commission_rate?: string; effective_commission_rate?: string; net_earnings: string };
export type Goal = { id: number; period: string; period_start: string; period_end: string; target_trips: number; target_earnings: string; trips_done: number; earnings_done: string; reached_at: string | null };
export type Statement = { year: number; month: number; trips: number; gross_earnings: string; bonuses: string; commission: string; net_earnings: string; csv_url: string; pdf_url: string };
export type Tier = { current: string; progress: { completed_trips: number; rating_average: number | null; rating_count?: number; acceptance_rate: number }; rules: { code: string; label: string; min_trips: number; min_rating: string; min_acceptance: string; rank: number }[]; note: string };
export type Ratings = import("@/components/RatingBadge").RatingMeta & { rating_average: number | null; rating_count: number; distribution: Record<string, number>; results: { reference: string; service_type: string; rating: number; comment: string; tip: string; rated_at: string | null }[] };
export type Heatmap = { hours: number; cell_degrees: number; points: { lat: number; lng: number; count: number }[]; total: number };
export type Announcement = { id: number; title: string; body: string; audience: string; published_at: string | null; service_key: string };
export type Selfie = { required: boolean; latest: { id: number; status: string; score: string | null; provider: string; created_at: string } | null };
export type Promo = {
  code: string;
  name: string;
  description: string;
  discount_label: string;
  discount_type: string;
  discount_value: string;
  currency: string;
  minimum_order_value: string;
  maximum_discount: string | null;
  schedule: string;
  services: string[];
  first_time_customers_only: boolean;
  valid_until: string | null;
  days_left: number | null;
  is_saved: boolean;
  is_private: boolean;
};
export type PromoList = { results: Promo[]; saved_code: string; saved: Promo | null };
