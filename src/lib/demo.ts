// DEMO MODE ONLY (NEXT_PUBLIC_DEMO_MODE=true). A small in-browser stand-in for the Django
// API so every screen can be shown without a backend. All names, prices and numbers here
// are SAMPLE DATA — the app shows a "Demo data" banner whenever this file is in use.
// Prices mirror the backend's seeded PLACEHOLDER tariffs; they are not live Rydnow prices.
import { ApiError } from "./api";
import { buildOnboarding, DOC_LABEL, missingProfileFields, SERVICE_DOCUMENTS, serviceCards } from "./rider-onboarding";
import type { ProfileInput } from "./rider-onboarding";
import { coordsFromOsmId, encodeOsmPlaceId } from "./place";
import type * as T from "./types";
import { FALLBACK_BIN_SIZES } from "./bins";
import { disposalDecision, inferWasteCategory, isWasteCategory, normaliseWasteDescription, offersPaused, tripLocksShift, wasteDescriptionError } from "./waste";

type Q = Record<string, string | number | boolean | undefined | null>;
const KEY = "rydnow.demo.state.v1";
const ACCRA = { lat: 5.6037, lng: -0.187 };

export const DEMO_CODE = "123456";
type DemoRole = "customer" | "rider" | "both";
type DemoAccounts = { customer: boolean; rider: boolean; riderStatus: "pending" | "verified" | "under_review" | "approved" | "rejected" | "suspended" };
type QualRec = { id: number; status: string; reason: string };
const DEMO_PHOTO = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
let roleHint: DemoRole = "customer";
export function setDemoRole(r: DemoRole) {
  roleHint = r;
  if (typeof window !== "undefined") window.localStorage.setItem("rydnow.demo.role", r);
}
function hintedAccounts(): DemoAccounts {
  if (roleHint === "both") return { customer: true, rider: true, riderStatus: "verified" };
  if (roleHint === "rider") return { customer: false, rider: true, riderStatus: "verified" };
  return { customer: true, rider: false, riderStatus: "pending" };
}

const now = () => Date.now();
const iso = (ms = now()) => new Date(ms).toISOString();
const ago = (min: number) => iso(now() - min * 60000);
const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
function km(a: { lat: number | null; lng: number | null }, b: { lat: number | null; lng: number | null }) {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return 0;
  const R = 6371, dLat = ((b.lat - a.lat) * Math.PI) / 180, dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x)) * 1.25; // road factor
}

const CONFIG: T.AppConfig = {
  currency: "GHS",
  services: [
    { key: "okada", label: "Okada ride", availability: "available", bookable: true, pricing: "base_plus_per_km", fare: { base_fare: "5.00", per_km: "2.00", minimum_fare: "5.00", is_placeholder: true, per_stop_fee: "2.00", max_stops: 3 } },
    { key: "parcel", label: "Parcel delivery", availability: "available", bookable: true, pricing: "base_plus_per_km", fare: { base_fare: "8.00", per_km: "2.50", minimum_fare: "8.00", is_placeholder: true, per_stop_fee: "2.00", max_stops: 3 } },
    { key: "waste-bin", label: "Waste collection", availability: "available", bookable: true, pricing: "fixed", fare: null },
  ],
  waste_price_items: [
    { code: "bin-household", kind: "bin", waste_type: "household", bin_size: "", frequency: "", label: "Household bin", price: "15.00", unit: "per_bin", is_placeholder: true },
    { code: "pickup-bulky", kind: "pickup", waste_type: "bulky", bin_size: "", frequency: "", label: "Bulky items pickup", price: "40.00", unit: "per_pickup", is_placeholder: true },
    { code: "pickup-recyclable", kind: "pickup", waste_type: "recyclable", bin_size: "", frequency: "", label: "Recyclables pickup", price: "12.00", unit: "per_pickup", is_placeholder: true },
    { code: "plan-household-weekly", kind: "subscription", waste_type: "household", bin_size: "", frequency: "weekly", label: "Weekly household plan", price: "55.00", unit: "per_period", is_placeholder: true },
  ],
  payment_methods: ["momo", "card", "wallet", "cash"],
  momo_networks: [
    { key: "mtn", label: "MTN MoMo" },
    { key: "telecel", label: "Telecel Cash" },
    { key: "airteltigo", label: "AirtelTigo Money" },
  ],
  card_brands: ["visa", "mastercard"],
  card_fee: { bearer: "customer", pct: "1.95", fixed: "0.00" },
  card_save_charge_amount: "1.00",
  cancellation: { fee: "2.00", free_window_minutes: 5 },
  quote_ttl_seconds: 600,
  rider: { min_job_deposit: "50.00", offer_ttl_seconds: 45, instant_payout_threshold: "200.00", max_withdrawals_per_day: 3, selfie_check_hours: 24 },
  languages: [
    { code: "en", label: "English" },
    { code: "tw", label: "Twi" },
    { code: "gaa", label: "Ga" },
    { code: "ee", label: "Ewe" },
    { code: "ha", label: "Hausa" },
  ],
  support_categories: [
    { key: "booking", label: "A trip or booking" },
    { key: "payment", label: "Payment or refund" },
    { key: "parcel_damage", label: "Parcel damaged" },
    { key: "parcel_loss", label: "Parcel lost" },
    { key: "dispute", label: "Dispute a charge" },
    { key: "account", label: "My account" },
    { key: "other", label: "Something else" },
  ],
};

const LANDMARKS: T.PlaceResult[] = [
  { source: "landmark", id: 1, name: "Accra Mall", address: "Accra Mall, Spintex Rd", landmark: "Accra Mall", directions: "", ghana_post_gps: "GA-492-5735", lat: 5.6225, lng: -0.173 },
  { source: "landmark", id: 2, name: "Madina Market", address: "Madina Market, Madina", landmark: "Madina Market", directions: "", ghana_post_gps: "", lat: 5.683, lng: -0.167 },
  { source: "landmark", id: 3, name: "Kaneshie Market", address: "Kaneshie Market, Kaneshie", landmark: "Kaneshie Market", directions: "", ghana_post_gps: "", lat: 5.5662, lng: -0.2344 },
  { source: "landmark", id: 4, name: "Kotoka Airport (T3)", address: "Kotoka International Airport T3", landmark: "Terminal 3", directions: "", ghana_post_gps: "GL-100-1234", lat: 5.6052, lng: -0.1668 },
  { source: "landmark", id: 5, name: "Osu Oxford Street", address: "Oxford St, Osu", landmark: "Osu Castle Rd junction", directions: "", ghana_post_gps: "", lat: 5.556, lng: -0.1823 },
  { source: "landmark", id: 6, name: "University of Ghana, Legon", address: "UG Legon main gate", landmark: "Main gate", directions: "", ghana_post_gps: "", lat: 5.6505, lng: -0.1869 },
  { source: "landmark", id: 7, name: "Circle (Kwame Nkrumah Interchange)", address: "Kwame Nkrumah Circle", landmark: "Circle overpass", directions: "", ghana_post_gps: "", lat: 5.5717, lng: -0.2148 },
];

const OSM_PLACES: { name: string; address: string; secondary: string; lat: number; lng: number }[] = [
  { name: "Ankpa Kooko Abbey Street", address: "Madina, Ankpa Kooko Abbey Street, North Legon", secondary: "Madina, Accra", lat: 5.681234, lng: -0.163456 },
  { name: "Captain Street", address: "Captain Street, East Legon Hills, Greater Accra", secondary: "East Legon Hills", lat: 5.650112, lng: -0.148903 },
];

const GOOGLE_PLACES: { id: string; name: string; address: string; secondary: string; lat: number; lng: number }[] = [
  { id: "ChIJ_kaneshieMarket01", name: "Kaneshie Market", address: "Kaneshie Market, Winneba Rd, Accra", secondary: "Accra, Ghana", lat: 5.5662, lng: -0.2344 },
  { id: "ChIJ_accraMall01", name: "Accra Mall", address: "Accra Mall, Tetteh Quarshie Interchange, Accra", secondary: "Spintex, Accra", lat: 5.6225, lng: -0.173 },
  { id: "ChIJ_osuOxford01", name: "Oxford Street", address: "Oxford St, Osu, Accra", secondary: "Osu, Accra", lat: 5.556, lng: -0.1823 },
  { id: "ChIJ_madinaZongo01", name: "Madina Zongo Junction", address: "Zongo Junction, Madina, Accra", secondary: "Madina, Accra", lat: 5.683, lng: -0.167 },
  { id: "ChIJ_independenceArch01", name: "Independence Arch", address: "Independence Arch, Black Star Square, Accra", secondary: "Accra, Ghana", lat: 5.548, lng: -0.1926 },
  { id: "ChIJ_makolaMarket01", name: "Makola Market", address: "Makola Market, Accra", secondary: "Accra Central", lat: 5.547, lng: -0.207 },
  { id: "ChIJ_tettehQuarshie01", name: "Tetteh Quarshie Interchange", address: "Tetteh Quarshie Interchange, Accra", secondary: "Accra, Ghana", lat: 5.622, lng: -0.176 },
  { id: "ChIJ_37Hospital01", name: "37 Military Hospital", address: "37 Military Hospital, Accra", secondary: "Accra, Ghana", lat: 5.586, lng: -0.182 },
  { id: "ChIJ_achimotaMall01", name: "Achimota Mall", address: "Achimota Mall, Accra", secondary: "Achimota, Accra", lat: 5.623, lng: -0.232 },
  { id: "ChIJ_kotokaAirport01", name: "Kotoka International Airport", address: "Kotoka International Airport, Accra", secondary: "Accra, Ghana", lat: 5.6052, lng: -0.1668 },
  { id: "ChIJ_details_fail", name: "Closed Billing Gate", address: "Closed Billing Gate, Accra", secondary: "Accra, Ghana", lat: 5.603, lng: -0.187 },
];

type Bk = T.Booking & { _created: number; _sim?: boolean; _customerSide?: boolean };
type State = {
  v: 1;
  wallet: number;
  riderWallet: number;
  riderOnline: boolean;
  onlineAt: number | null;
  cards: T.SavedCard[];
  places: T.Landmark[];
  contacts: T.EmergencyContact[];
  recurring: T.Recurring[];
  bookings: Bk[];
  riderJobs: Bk[];
  offer: (T.Offer & { _at: number }) | null;
  offerCooldown: number;
  tx: T.WalletTx[];
  riderTx: T.WalletTx[];
  withdrawals: T.Withdrawal[];
  notices: T.Notice[];
  tickets: T.Ticket[];
  chats: Record<string, T.ChatMsg[]>;
  goals: T.Goal[];
  sites: T.WasteSite[];
  businesses: T.Business[];
  prefs: T.Prefs;
  customerProfile: T.CustomerProfile;
  riderProfile: T.RiderProfile;
  docs: T.RiderDoc[];
  quals: Record<string, QualRec>;
  momoNumber: string;
  selfieAt: number;
  seq: number;
  referralApplied: boolean;
  savedPromo?: string;
  offersMade?: number;
  accounts?: DemoAccounts;
  quotes: StoredQuote[];
  proofFiles: Record<string, string>;
  wasteTrip: T.WasteTrip | null;
};
type StoredQuote = T.PriceQuote & { pickup: { lat: number; lng: number }; dropoff?: { lat: number; lng: number } };

function seedBooking(p: Partial<Bk> & { service_type: T.ServiceKey; status: T.BookingStatus; total: number; min: number }): Bk {
  const pickup = p.pickup ?? { address: "East Legon, A&C Mall", lat: 5.6355, lng: -0.1615, landmark: "A&C Mall car park", directions: "" };
  const destination = p.service_type === "waste-bin" ? null : p.destination ?? { address: "Osu Oxford Street", lat: 5.556, lng: -0.1823 };
  const fee = p.total * 0.0195;
  const id = p.id ?? `demo-${Math.random().toString(36).slice(2, 10)}`;
  return {
    id,
    reference: p.reference ?? `RYD-${Math.floor(100000 + Math.random() * 899999)}`,
    service_type: p.service_type,
    status: p.status,
    status_message: "",
    payment_method: p.payment_method ?? "momo",
    payment_status: p.status === "completed" ? "paid" : "pending",
    pickup,
    destination,
    stops: [],
    scheduled_for: null,
    recipient_name: p.service_type === "parcel" ? "Kwame Boateng" : "",
    passenger_name: "",
    notes: "",
    details: p.details ?? {},
    currency: "GHS",
    base_fare: money(p.total),
    timing_adjustment: "0.00",
    discount_amount: "0.00",
    total_fare: money(p.total),
    tip_amount: p.tip_amount ?? "0.00",
    fare_breakdown: { currency: "GHS", lines: [{ key: "base", label: "Base fare", amount: money(p.total) }], total: money(p.total), tip: "0.00", amount_due: money(p.total), card_fee: { key: "card_processing_fee", label: "Card processing fee", amount: money(fee) }, amount_due_by_card: money(p.total + fee) },
    cancellation_fee: "0.00",
    free_cancellation_until: null,
    rider_id: 7,
    customer_id: 3,
    share_path: null,
    tracking: { reference: "", status: p.status, status_message: "", pickup, destination, rider: null },
    customer_rating: p.customer_rating ?? null,
    rider_rating: null,
    created_at: ago(p.min),
    completed_at: p.status === "completed" ? ago(p.min - 18) : null,
    trip_started: p.status === "completed",
    handover_verified: p.status === "completed",
    rider_info: { first_name: "Kofi", rider_code: "RYD-K0F1", plate_number: "M-24-GR 4471", bike: "Red Haojue HJ125", rating: 4.9, completed_trips: 1284, photo_url: null },
    customer_info: { first_name: "Ama", rating: 4.8 },
    start_pin: "4821",
    handover_pin: p.service_type === "parcel" ? "7390" : undefined,
    _created: now() - p.min * 60000,
  };
}

function withSeedDisposal(b: Bk): Bk {
  if (b.service_type !== "waste-bin" || b.status !== "completed" || b.disposal_proof) return b;
  b.waste_description = b.waste_description || "Household waste by the gate";
  b.waste_category = b.waste_category || "household";
  b.disposed_at = b.completed_at ?? null;
  b.status_message = "Disposed";
  b.disposal = { at: b.completed_at ?? null, latitude: 5.689, longitude: -0.057, site_name: "Kpone landfill", photo_url: DEMO_PHOTO };
  b.disposal_proof = {
    id: 7,
    latitude: 5.689,
    longitude: -0.057,
    accuracy_m: 12,
    captured_at: b.completed_at ?? null,
    created_at: b.completed_at || iso(),
    photo_url: DEMO_PHOTO,
    flags: [],
    matched_site: "Kpone landfill",
    distance_to_nearest_pickup_m: 14000,
    distance_to_site_m: 40,
  };
  b.disposal_proofs = b.disposal_proof ? [b.disposal_proof] : [];
  return b;
}

function seed(): State {
  return {
    v: 1,
    wallet: 45,
    riderWallet: 181.58,
    riderOnline: false,
    onlineAt: null,
    cards: [{ id: 11, brand: "visa", card_type: "debit", last4: "4081", exp_month: "09", exp_year: "2028", bank: "GCB Bank", reusable: true, is_default: true }],
    places: [
      { id: 21, name: "Home", address: "East Legon, Boundary Rd", landmark: "Blue gate opposite Shell", directions: "Second house after the speed ramp", ghana_post_gps: "GA-543-0973", lat: 5.6355, lng: -0.1615, is_default: true },
      { id: 22, name: "Work", address: "Airport City, Liberation Rd", landmark: "One Airport Square", directions: "", ghana_post_gps: "GL-040-1234", lat: 5.6047, lng: -0.1785, is_default: false },
    ],
    contacts: [{ id: 31, name: "Efua Mensah", phone: "+233244123456", relationship: "Sister", is_primary: true }],
    recurring: [
      { id: 41, service_type: "waste-bin", status: "active", frequency: "weekly", weekdays: "1", day_of_month: null, pickup_time: "07:30:00", pickup_address: "East Legon, Boundary Rd", pickup_lat: 5.6355, pickup_lng: -0.1615, pickup_landmark: "Blue gate", destination_address: "", destination_lat: null, destination_lng: null, passenger_name: "", passenger_phone: "", notes: "2 bins by the gate", payment_method: "momo", next_booking_date: new Date(now() + 4 * 86400000).toISOString().slice(0, 10), end_date: null, skipped_dates: [] },
    ],
    bookings: [
      seedBooking({ service_type: "okada", status: "completed", total: 18.5, min: 60 * 26, customer_rating: 5, payment_method: "momo" }),
      seedBooking({ service_type: "parcel", status: "completed", total: 32, min: 60 * 50, customer_rating: 4, payment_method: "card", destination: { address: "Kaneshie Market", lat: 5.5662, lng: -0.2344 } }),
      withSeedDisposal(seedBooking({ service_type: "waste-bin", status: "completed", total: 30, min: 60 * 24 * 6, payment_method: "cash", details: { waste_description: "Household waste by the gate", waste_category: "household" } })),
      seedBooking({ service_type: "okada", status: "cancelled", total: 12, min: 60 * 24 * 9, payment_method: "cash" }),
    ],
    riderJobs: [],
    offer: null,
    offerCooldown: 0,
    tx: [
      { id: 1, reference: "CWT-1001", type: "deposit", amount: "50.00", balance_after: "50.00", description: "Top-up by MTN MoMo", created_at: ago(60 * 72), status: "completed" },
      { id: 2, reference: "CWT-1002", type: "payment", amount: "-18.50", balance_after: "31.50", description: "Okada ride RYD-482911", created_at: ago(60 * 26), status: "completed" },
      { id: 3, reference: "CWT-1003", type: "referral", amount: "5.00", balance_after: "36.50", description: "Welcome referral bonus", created_at: ago(60 * 20), status: "completed" },
      { id: 4, reference: "CWT-1004", type: "deposit", amount: "8.50", balance_after: "45.00", description: "Top-up by Visa •4081", created_at: ago(60 * 3), status: "completed" },
    ],
    riderTx: [
      { id: 1, reference: "WT-2001", type: "deposit", direction: "credit", amount: "50.00", balance_after: "50.00", description: "Security deposit (MTN MoMo)", created_at: ago(60 * 24 * 30) },
      { id: 2, reference: "WT-2002", type: "earning", direction: "credit", amount: "15.73", balance_after: "65.73", description: "Trip RYD-482911", booking_ref: "RYD-482911", created_at: ago(60 * 26) },
      { id: 3, reference: "WT-2003", type: "earning", direction: "credit", amount: "28.80", balance_after: "94.53", description: "Parcel RYD-771020", created_at: ago(60 * 20) },
      { id: 4, reference: "WT-2004", type: "bonus", direction: "credit", amount: "15.00", balance_after: "109.53", description: "Weekly streak bonus", created_at: ago(60 * 10) },
      { id: 5, reference: "WT-2005", type: "earning", direction: "credit", amount: "72.05", balance_after: "181.58", description: "6 trips today", created_at: ago(40) },
    ],
    withdrawals: [{ id: 51, reference: "WD-88120", amount: "120.00", fee: "0.00", net_amount: "120.00", status: "completed", method: "mobile_money", account_name: "Kofi Asante", account_number: "******4987", requested_at: ago(60 * 24 * 2), processed_at: ago(60 * 24 * 2 - 1), failure_reason: "" }],
    notices: [
      { id: 61, title: "Trip completed", body: "Your okada ride to Osu Oxford Street is complete. Thanks for riding with Rydnow!", category: "booking", event_key: "booking.completed", is_read: false, read_at: null, created_at: ago(60 * 26) },
      { id: 62, title: "Referral bonus", body: "GH₵5.00 has been added to your wallet.", category: "wallet", event_key: "referral.rewarded", is_read: false, read_at: null, created_at: ago(60 * 20) },
      { id: 63, title: "Waste pickup on Tuesday", body: "Your weekly bin collection is booked for Tuesday 07:30.", category: "booking", event_key: "recurring.reminder", is_read: true, read_at: ago(60 * 5), created_at: ago(60 * 30) },
    ],
    tickets: [{ id: 71, reference: "SUP-2041", category: "payment", subject: "Charged twice for one trip", status: "pending_staff", sla_due_at: iso(now() + 3600 * 1000 * 5), assigned_to: 2, refund: null, resolution: "", created_at: ago(60 * 8), messages: [{ id: 1, author: 3, body: "I see two MoMo debits for RYD-482911.", created_at: ago(60 * 8) }, { id: 2, author: 2, body: "Thanks Ama — we're checking with the network and will update you today.", created_at: ago(60 * 6) }] }],
    chats: {},
    goals: [{ id: 81, period: "week", period_start: new Date(now() - 3 * 86400000).toISOString().slice(0, 10), period_end: new Date(now() + 4 * 86400000).toISOString().slice(0, 10), target_trips: 60, target_earnings: "600.00", trips_done: 38, earnings_done: "412.40", reached_at: null }],
    sites: [{ id: 91, business: null, customer: 3, name: "Family compound", address_line: "East Legon, Boundary Rd", city: "Accra", landmark: "Blue gate", digital_address: "GA-543-0973", latitude: 5.6355, longitude: -0.1615, is_multi_unit: true, notes: "", units: [{ id: 1, label: "Main house", contact_name: "Ama", contact_phone: "+233201111111", notes: "" }, { id: 2, label: "Boys' quarters", contact_name: "Yaw", contact_phone: "+233205555555", notes: "" }] }],
    businesses: [],
    prefs: { marketing_email: true, marketing_sms: false, marketing_push: true, whatsapp_opt_in: false, unsubscribed_at: null },
    customerProfile: { role: "customer", full_name: "Ama Mensah", phone: "+233201111111", email: "ama@example.com", preferred_language: "en", referral_code: "AMA5K2", photo_url: null, total_bookings: 14, rating_average: 4.8, outstanding_fees: "0.00" },
    riderProfile: { role: "rider", id: "demo-rider", rider_code: "RYD-K0F1", phone: "+233202222222", full_name: "Kofi Asante", preferred_language: "en", date_of_birth: "1994-03-12", gender: "male", ghana_card_number: "GHA-7********-3", city: "Accra", address: "Madina, Zongo Junction", emergency_contact_name: "Akua Asante", emergency_contact_phone: "+233244555111", emergency_contact_relationship: "Wife", motorbike_model: "Haojue HJ125", motorbike_plate_number: "M-24-GR 4471", motorbike_color: "Red", motorbike_year: 2022, license_number: "DL-4471-22", license_expiry_date: "2027-11-30", photo_url: DEMO_PHOTO, momo_network: "mtn", momo_number_masked: "******4987", momo_account_name: "Kofi Asante", profile_missing_fields: [], profile_completion: 100 },
    docs: [
      { id: 1, document_type: "ghana_card_front", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 2, document_type: "selfie", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 3, document_type: "licence_front", file: "", document_number: "DL-4471-22", expiry_date: "2027-11-30", status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 4, document_type: "licence_back", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 5, document_type: "insurance", file: "", document_number: "", expiry_date: "2027-01-31", status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 6, document_type: "roadworthy", file: "", document_number: "", expiry_date: "2027-02-28", status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 7, document_type: "bike_photo", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 8, document_type: "bike_registration", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 9, document_type: "proof_of_address", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 20) },
      { id: 10, document_type: "ghana_card_back", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 40) },
      { id: 11, document_type: "waste_permit", file: "", document_number: "", expiry_date: null, status: "approved", notes: "", uploaded_at: ago(60 * 24 * 20) },
    ],
    quals: {
      okada: { id: 1, status: "approved", reason: "" },
      parcel: { id: 2, status: "approved", reason: "" },
      "waste-bin": { id: 3, status: "pending", reason: "" },
    },
    momoNumber: "0244444987",
    selfieAt: now() - 3600 * 1000,
    seq: 1000,
    referralApplied: false,
    quotes: [],
    proofFiles: {},
    wasteTrip: null,
  };
}

let mem: State | null = null;
function load(): State {
  if (mem) return mem;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    mem = raw ? (JSON.parse(raw) as State) : seed();
    for (const b of mem.bookings) b.stops ??= [];
    for (const b of mem.riderJobs) b.stops ??= [];
    mem.quotes ??= [];
    mem.proofFiles ??= {};
    mem.wasteTrip ??= null;
    for (const b of mem.bookings) b.disposal_proofs ??= b.disposal_proofs ?? [];
    mem.momoNumber ??= mem.riderProfile?.momo_number_masked || "";
    mem.quals ??= {};
    const storedQuals = mem.quals as Record<string, QualRec | string>;
    for (const [k, v] of Object.entries(storedQuals)) {
      if (typeof v === "string") mem.quals[k] = { id: k.length, status: v, reason: "" };
    }
    if (mem.riderProfile && !mem.riderProfile.photo_url && mem.riderProfile.profile_completion >= 100) mem.riderProfile.photo_url = DEMO_PHOTO;
  } catch {
    mem = seed();
  }
  if (typeof window !== "undefined") {
    const stored = window.localStorage.getItem("rydnow.demo.role");
    if (stored === "customer" || stored === "rider" || stored === "both") roleHint = stored;
  }
  return mem!;
}
function save() {
  if (mem && typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify(mem));
}
export function resetDemo() {
  mem = seed();
  save();
}

function fail(status: number, detail: string, code = ""): never {
  throw new ApiError(status, detail, { detail, code });
}

// ------------------------------------------------------------------ simulation
function simulate(s: State) {
  const t = now();
  for (const b of s.bookings) {
    if (!b._sim || !["pending", "accepted", "en-route", "arrived"].includes(b.status)) continue;
    const age = (t - b._created) / 1000;
    const prev = b.status;
    if (age < 6) b.status = "pending";
    else if (age < 8) b.status = "accepted";
    else if (age < 70) b.status = "en-route";
    else b.status = "arrived";
    if (b.service_type !== "waste-bin" && age > 85) b.trip_started = true;
    if (b.status !== "pending" && !b.rider_info) {
      b.rider_id = 7;
      b.rider_info = { first_name: "Kofi", rider_code: "RYD-K0F1", plate_number: "M-24-GR 4471", bike: "Red Haojue HJ125", rating: 4.9, completed_trips: 1284, photo_url: null };
    }
    if (prev === "pending" && b.status !== "pending") notice(s, "Rider found", `Kofi is on the way on a Red Haojue (M-24-GR 4471). Your trip PIN is ${b.start_pin}.`, "booking.accepted");
    const p = b.pickup;
    const progress = Math.min(1, Math.max(0, (age - 6) / 64));
    const from = { lat: (p.lat ?? ACCRA.lat) + 0.012, lng: (p.lng ?? ACCRA.lng) - 0.01 };
    // After the start PIN the rider rides pickup → each stop → drop-off, ~40 s per leg (stops held "arrived" for a beat).
    let riderPos: { lat: number; lng: number } | null = null;
    let target: { lat: number | null; lng: number | null } = p;
    if (b.status !== "pending") {
      if (b.trip_started && b.destination) {
        const legs = [p, ...(b.stops ?? []), b.destination];
        const tt = Math.max(0, age - 85);
        const li = Math.min(legs.length - 2, Math.floor(tt / 40));
        const f = Math.min(1, (tt - li * 40) / 32);
        riderPos = lerp(legs[li]!, legs[li + 1]!, f);
        target = legs[li + 1]!;
        (b.stops ?? []).forEach((st, i) => {
          if (li > i + 1 || (li === i + 1 && f > 0)) {
            st.status = "done";
            st.arrived_at ??= iso();
            st.completed_at ??= iso();
          } else if (li === i && f >= 1) {
            st.status = "arrived";
            st.arrived_at ??= iso();
          }
        });
      } else riderPos = lerp(from, p, progress);
    }
    const dist = riderPos ? km(riderPos, target) : null;
    b.tracking = {
      reference: b.reference,
      status: b.status,
      status_message: "",
      pickup: b.pickup,
      destination: b.destination,
      rider: riderPos ? { first_name: "Kofi", rating: "4.90", lat: riderPos.lat, lng: riderPos.lng, location_updated_at: iso(), distance_km: dist ? Math.round(dist * 100) / 100 : 0, eta_minutes: dist ? Math.max(1, Math.ceil((dist / 22) * 60)) : 1 } : null,
    };
    b.cancellation_fee = b.status === "pending" || age < 300 ? (b.status === "en-route" || b.status === "arrived" ? CONFIG.cancellation.fee : "0.00") : CONFIG.cancellation.fee;
    b.free_cancellation_until = b.status === "pending" || b.status === "accepted" ? iso(b._created + CONFIG.cancellation.free_window_minutes * 60000) : null;
  }
  // rider offers
  if (offersPaused(s.wasteTrip)) s.offer = null;
  else if (s.riderOnline && !s.riderJobs.some((j) => ["accepted", "en-route", "arrived"].includes(j.status))) {
    if (s.offer && t > new Date(s.offer.expires_at).getTime()) {
      s.offer = null;
      s.offerCooldown = t + 4000;
    }
    if (!s.offer && t > s.offerCooldown && s.onlineAt && t - s.onlineAt > 2500) {
      const pick = LANDMARKS[Math.floor(Math.random() * 3)]!;
      const drop = LANDMARKS[3 + Math.floor(Math.random() * 3)]!;
      const svc: T.ServiceKey = Math.random() > 0.35 ? "okada" : "parcel";
      const n = s.offersMade ?? 0;
      s.offersMade = n + 1;
      const extra = n % 2 === 0 ? [LANDMARKS[6]!, LANDMARKS[5]!] : [];
      s.offer = { id: ++s.seq, booking_id: `demo-job-${s.seq}`, reference: `RYD-${Math.floor(100000 + Math.random() * 899999)}`, service_type: svc, pickup: pick.address, destination: drop.address, distance_km: "1.40", expires_at: iso(t + CONFIG.rider.offer_ttl_seconds * 1000), fare: "15.00", pickup_lat: pick.lat, pickup_lng: pick.lng, destination_lat: drop.lat, destination_lng: drop.lng, pickup_landmark: pick.landmark, payment_method: Math.random() > 0.5 ? "momo" : "cash", estimated_distance_km: 1.4, details: svc === "parcel" ? { size: "small", weight_kg: 2 } : {}, stops: extra.map((y, i) => ({ order: i + 1, address: y.address, lat: y.lat, lng: y.lng, landmark: y.landmark })), seconds_left: CONFIG.rider.offer_ttl_seconds, _at: t };
    }
  }
}
function lerp(a: { lat: number | null; lng: number | null }, b: { lat: number | null; lng: number | null }, f: number) {
  return { lat: (a.lat ?? 0) + ((b.lat ?? 0) - (a.lat ?? 0)) * f, lng: (a.lng ?? 0) + ((b.lng ?? 0) - (a.lng ?? 0)) * f };
}
function notice(s: State, title: string, body: string, key: string) {
  s.notices.unshift({ id: ++s.seq, title, body, category: "booking", event_key: key, is_read: false, read_at: null, created_at: iso() });
}
function strip<B extends Bk>(b: B): T.Booking {
  const { _created, _sim, _customerSide, ...rest } = b;
  void _created; void _sim; void _customerSide;
  return rest;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, payload] = dataUrl.split(",");
  const mime = /data:(.*?);/.exec(meta || "")?.[1] || "image/jpeg";
  const binary = atob(payload || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function fileToDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return `data:${file.type || "image/jpeg"};base64,${btoa(binary)}`;
}

function proofPhotoProblem(photo: unknown) {
  if (!photo || typeof photo !== "object") fail(400, "Add a photo.", "photo_required");
  const file = photo as File;
  const name = String(file.name || "");
  const type = String(file.type || "").toLowerCase();
  if (/\.heic$|\.heif$/i.test(name) || type === "image/heic" || type === "image/heif") fail(415, "That photo is HEIC. Use the camera so it saves as a JPG.", "file_type_invalid");
  if (file.size > 6 * 1024 * 1024) fail(413, "That photo is over 6 MB.");
}

function proofCoords(body: Record<string, unknown>) {
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) fail(400, "Turn on location. This photo needs a GPS fix before it can be sent.", "gps_required");
  const accuracy = body.accuracy_m == null || body.accuracy_m === "" ? null : Number(body.accuracy_m);
  return { latitude, longitude, accuracy_m: accuracy != null && Number.isFinite(accuracy) ? accuracy : null, captured_at: String(body.captured_at || iso()) };
}

function mirrorBooking(s: State, bk: Bk) {
  const patch = {
    status: bk.status,
    status_message: bk.status_message,
    trip_started: bk.trip_started,
    payment_status: bk.payment_status,
    completed_at: bk.completed_at,
    disposed_at: bk.disposed_at,
    loading_proof: bk.loading_proof,
    disposal: bk.disposal,
    disposal_proof: bk.disposal_proof,
    disposal_proofs: bk.disposal_proofs,
  };
  for (const list of [s.bookings, s.riderJobs]) {
    const other = list.find((item) => item.id === bk.id);
    if (other && other !== bk) Object.assign(other, patch);
  }
}

function ensureWasteTrip(s: State, job: Bk): T.WasteTrip {
  const open = s.wasteTrip && !["complete", "completed"].includes(String(s.wasteTrip.status).toLowerCase()) ? s.wasteTrip : null;
  const row = {
    id: job.id,
    reference: job.reference,
    status: job.status,
    status_message: job.status_message,
    waste_description: job.waste_description || "",
    waste_category: job.waste_category || "",
    pickup: { address: job.pickup.address, lat: job.pickup.lat, lng: job.pickup.lng },
    pickup_address: job.pickup.address,
    loading_proof: job.loading_proof ?? null,
  };
  if (open) {
    const jobs = open.jobs.filter((item) => item.id !== job.id);
    jobs.push(row);
    open.jobs = jobs;
    return open;
  }
  const trip: T.WasteTrip = {
    id: ++s.seq,
    status: "open",
    started_at: iso(),
    full_at: null,
    completed_at: null,
    offers_paused: false,
    review_note: "",
    matched_site: null,
    jobs: [row],
    disposal_proof: null,
  };
  s.wasteTrip = trip;
  return trip;
}

// Demo promotions (mirrors GET /api/promos/). RYDNOW10 stays valid for older demo links.
const PROMOS: T.Promo[] = [
  { code: "RYDE15", name: "15% off rides this week", description: "Save on any okada ride or parcel delivery.", discount_label: "15% off", discount_type: "percentage", discount_value: "15.00", currency: "GHS", minimum_order_value: "0.00", maximum_discount: "6.00", schedule: "every day", services: ["okada", "parcel"], first_time_customers_only: false, valid_until: new Date(Date.now() + 6 * 86400000).toISOString(), days_left: 6, is_saved: false, is_private: false },
  { code: "PARCEL5", name: "GH₵5 off parcels", description: "Send a package across Accra for less.", discount_label: "GH₵5.00 off", discount_type: "fixed", discount_value: "5.00", currency: "GHS", minimum_order_value: "15.00", maximum_discount: null, schedule: "Mon–Fri", services: ["parcel"], first_time_customers_only: false, valid_until: null, days_left: null, is_saved: false, is_private: false },
  { code: "RYDNOW10", name: "10% off your next trip", description: "A welcome treat from Rydnow.", discount_label: "10% off", discount_type: "percentage", discount_value: "10.00", currency: "GHS", minimum_order_value: "0.00", maximum_discount: "5.00", schedule: "every day", services: [], first_time_customers_only: false, valid_until: null, days_left: null, is_saved: false, is_private: false },
];
function findPromo(code: string) {
  return PROMOS.find((p) => p.code === code.trim().toUpperCase());
}
function promoList(s: State): T.PromoList {
  const saved = s.savedPromo ? findPromo(s.savedPromo) ?? null : null;
  return { results: PROMOS.map((p) => ({ ...p, is_saved: p.code === s.savedPromo })), saved_code: s.savedPromo ?? "", saved: saved ? { ...saved, is_saved: true } : null };
}
const pin4 = () => String(Math.floor(1000 + Math.random() * 8999));
function makeStops(service: T.ServiceKey, list: (T.StopInput & { landmark?: string })[] | undefined): T.BookingStop[] {
  return (list ?? []).map((x, i) => ({ order: i + 1, address: x.address, lat: x.lat ?? null, lng: x.lng ?? null, landmark: x.landmark ?? "", note: x.note ?? "", contact_name: x.contact_name ?? "", contact_phone: x.contact_phone ?? "", status: "pending", arrived_at: null, completed_at: null, needs_pin: service === "parcel", handover_pin: service === "parcel" ? pin4() : undefined }));
}
const hidePins = (b: T.Booking): T.Booking => ({ ...b, stops: (b.stops ?? []).map(({ handover_pin, ...st }) => (void handover_pin, st)) });

// Sample quote lines for demo mode. These strings are fixed display data, not a fare formula.
const WASTE_SAMPLE_TOTAL: Record<string, string> = {
  household: "15.00",
  plastic_recyclables: "12.00",
  garden: "18.00",
  construction_debris: "45.00",
  e_waste: "25.00",
  bulky_items: "40.00",
  other: "20.00",
};

function pricingQuote(s: State, body: Record<string, unknown>): T.PriceQuote {
  const service = String(body.service_type || "");
  if (service !== "okada" && service !== "parcel" && service !== "waste") fail(400, "Choose okada, parcel or waste.");
  const pickup = (body.pickup ?? {}) as { lat?: number; lng?: number };
  const dropoff = (body.dropoff ?? {}) as { lat?: number; lng?: number };
  if (pickup.lat == null || pickup.lng == null) fail(400, "Drop a pin for the pickup (latitude and longitude).");
  if (service === "parcel" && !(Number(body.weight_kg) > 0)) fail(400, "Enter the parcel weight in kilograms.");
  let wasteCategory = "";
  if (service === "waste") {
    const desc = normaliseWasteDescription(String(body.waste_description ?? ""));
    const descErr = wasteDescriptionError(desc);
    if (descErr) fail(400, descErr, "waste_description_invalid");
    const picked = String(body.waste_category ?? "").trim();
    if (picked && !isWasteCategory(picked)) fail(400, "Choose a waste type from the list.", "waste_category_invalid");
    wasteCategory = picked || inferWasteCategory(desc);
  } else if (dropoff.lat == null || dropoff.lng == null) fail(400, "A drop-off pin is required.");
  const total = service === "waste" ? WASTE_SAMPLE_TOTAL[wasteCategory] ?? "20.00" : "18.00";
  const stored: StoredQuote = {
    quote_id: `q-${++s.seq}`,
    service_type: service,
    currency: "GHS",
    total,
    expires_at: iso(now() + 10 * 60 * 1000),
    pickup: { lat: pickup.lat, lng: pickup.lng },
    ...(service === "waste" || dropoff.lat == null || dropoff.lng == null ? {} : { dropoff: { lat: dropoff.lat, lng: dropoff.lng } }),
    ...(wasteCategory ? { waste_category: wasteCategory } : {}),
    breakdown: service === "waste"
      ? {
          base_fare: total,
          distance_km: "0.00",
          distance_charge: "0.00",
          duration_min: "0",
          time_charge: "0.00",
          item_charge: "0.00",
          subtotal: total,
          multiplier: "1.00",
          multipliers_applied: [],
          minimum_applied: false,
          source: "zone",
        }
      : {
          base_fare: "8.00",
          distance_km: "4.50",
          distance_charge: "6.00",
          duration_min: "12",
          time_charge: "2.00",
          item_charge: service === "okada" ? "0.00" : "2.00",
          subtotal: "16.00",
          multiplier: "1.20",
          multipliers_applied: [{ name: "peak", value: "1.20" }],
          minimum_applied: false,
          source: "google",
        },
  };
  s.quotes.push(stored);
  const { pickup: _pickup, dropoff: _dropoff, ...quote } = stored;
  return quote;
}

function intent(amount: string, channel: "card" | "momo", purpose: string): T.PaymentIntent {
  const fee = channel === "card" ? (Number(amount) * Number(CONFIG.card_fee.pct)) / 100 : 0;
  const ref = `PAY-DEMO-${Math.floor(Math.random() * 1e8)}`;
  return {
    reference: ref,
    amount,
    currency: "GHS",
    status: channel === "momo" ? "awaiting_customer" : "pending",
    provider: "demo",
    network: channel === "card" ? "card" : "mtn",
    channel,
    display_text: channel === "momo" ? "DEMO: a MoMo prompt would appear on your phone. Approve it with your MoMo PIN." : "",
    authorization_url: channel === "card" ? `/payments/sandbox?reference=${ref}&demo=1&purpose=${purpose}` : "",
    access_code: "",
    ...(channel === "card"
      ? { processing_fee: money(fee), charge_amount: money(Number(amount) + fee), total_charged: money(Number(amount) + fee), line_items: [{ key: "amount", label: purpose.includes("deposit") ? "Wallet top-up" : "Fare", amount }, { key: "card_processing_fee", label: "Card processing fee", amount: money(fee) }] }
      : {}),
  };
}

function verificationOf(s: State): string {
  return s.accounts?.rider && s.accounts.riderStatus !== "verified" && s.accounts.riderStatus !== "approved" ? s.accounts.riderStatus : "verified";
}
function profileInput(s: State): ProfileInput {
  return { ...s.riderProfile, momo_number: s.momoNumber || s.riderProfile.momo_number_masked };
}
function syncProfile(s: State) {
  const missing = missingProfileFields(profileInput(s));
  s.riderProfile.profile_missing_fields = missing;
  s.riderProfile.profile_completion = Math.round(((16 - missing.length) / 16) * 100);
}
function onboardingOf(s: State): T.Onboarding {
  const eligible = s.riderWallet >= 50;
  return buildOnboarding({
    profile: profileInput(s),
    documents: s.docs.map((d) => ({ id: d.id, document_type: d.document_type, status: d.status, notes: d.notes, expiry_date: d.expiry_date, uploaded_at: d.uploaded_at })),
    qualifications: Object.entries(s.quals).map(([service, q]) => ({ id: q.id, service, status: q.status, rejected_reason: q.reason })),
    verification_status: verificationOf(s),
    wallet_eligible: eligible,
    wallet_issues: eligible ? [] : ["balance_below_minimum"],
    required_deposit: "50.00",
  });
}
function qualObject(s: State, service: string): T.Qualification {
  const q = s.quals[service]!;
  return {
    id: q.id,
    service,
    status: q.status,
    notes: q.reason,
    rejected_reason: q.reason,
    reviewed_at: null,
    reviewed_by: null,
    approved_at: q.status === "approved" ? iso() : null,
    approved_by: null,
    submitted_at: iso(),
    created_at: iso(),
  };
}

function riderStatus(s: State): T.RiderStatus {
  const approved = Object.entries(s.quals).filter(([, v]) => v.status === "approved").map(([k]) => k);
  const eligible = s.riderWallet >= 50;
  const ob = onboardingOf(s);
  const blockers: T.Blocker[] = ob.blockers.map((b) => ({ code: b.code, message: b.message, action: b.action || "" }));
  if (!s.riderOnline) blockers.push({ code: "offline", message: "You are offline.", action: "go_online" });
  const can = ob.blockers.length === 0;
  return {
    verification_status: verificationOf(s),
    rejection_reason: "",
    is_online: s.riderOnline,
    online_since: s.onlineAt ? iso(s.onlineAt) : null,
    approved_services: approved,
    readiness: { can_go_online: can, ready: can, blockers, warnings: [{ code: "insurance_expiring", message: "Motorbike insurance expires in 59 day(s).", action: "renew_document" }] },
    selfie_required: now() - s.selfieAt > 24 * 3600 * 1000,
    wallet: { balance: money(s.riderWallet), eligible, issues: eligible ? [] : ["balance_below_minimum"], required_deposit: "50.00" },
    onboarding: ob,
    stats: { rating_average: 4.9, rating_count: 1102, completed_trips: 1284, acceptance_rate: 94 },
    tier: { code: "gold", label: "Gold" },
    platform_fee_pct: "15.00",
  };
}

// ------------------------------------------------------------------ router
export async function demoRequest<R>(method: string, path: string, query: Q, body: unknown): Promise<R> {
  await new Promise((r) => setTimeout(r, 180 + Math.random() * 200));
  const s = load();
  simulate(s);
  const b = (body ?? {}) as Record<string, unknown>;
  const M = method.toUpperCase();
  const m = (re: RegExp) => path.match(re);
  let out: unknown;
  let x: RegExpMatchArray | null;

  if (path === "/app/config/") out = CONFIG;
  else if (path === "/auth/otp/request/") out = { detail: "If the number is valid, a code has been sent." };
  else if (path === "/auth/signup-code/check/") {
    // Demo: any 3+ character code is accepted except ones starting with "BAD".
    const code = String(b.code || "").trim().toUpperCase();
    if (code.length < 3 || code.startsWith("BAD")) fail(400, "We couldn't find that code. Check it or leave it empty.");
    out = { valid: true, code, kind: "promoter", detail: "Code accepted." };
  }
  else if (path === "/auth/login/" || path === "/auth/register/") {
    if (String(b.code) !== DEMO_CODE) fail(400, "That code is not right. In demo mode use 123456.");
    if (path === "/auth/register/") {
      const asked = String(b.role || "");
      if (asked !== "customer" && asked !== "rider" && asked !== "both") fail(400, "Choose customer, rider or both.");
      const wantsCustomer = asked !== "rider";
      const wantsRider = asked !== "customer";
      if (s.accounts) {
        const hasAll = (!wantsCustomer || s.accounts.customer) && (!wantsRider || s.accounts.rider);
        if (hasAll) fail(400, "An account with this number already exists. Sign in, then open Account and tap Become a rider if you want to ride.");
        if (wantsCustomer && !s.accounts.customer) s.accounts.customer = true;
        if (wantsRider && !s.accounts.rider) {
          s.accounts.rider = true;
          s.accounts.riderStatus = "pending";
        }
      } else s.accounts = { customer: wantsCustomer, rider: wantsRider, riderStatus: "pending" };
      if (b.full_name) {
        const name = String(b.full_name);
        if (s.accounts.customer) s.customerProfile.full_name = name;
        if (s.accounts.rider && wantsRider) s.riderProfile.full_name = name;
      }
      const open = s.accounts.rider && (asked === "rider" || asked === "both") ? "rider" : "customer";
      out = b.promo_code
        ? { ...authOut(s, open), promo_code_result: { code: String(b.promo_code).toUpperCase(), kind: "promoter", applied: true, message: "Code applied." } }
        : authOut(s, open);
      setDemoRole(open);
    } else {
      const open = s.accounts ? (s.accounts.customer ? "customer" : "rider") : roleHint === "rider" ? "rider" : "customer";
      out = authOut(s, open);
      setDemoRole(open);
    }
  } else if (path === "/auth/become-rider/") {
    const had = s.accounts ? { ...s.accounts } : hintedAccounts();
    const hadRider = had.rider;
    if (!hadRider) had.riderStatus = "pending";
    had.rider = true;
    s.accounts = had;
    if (!hadRider && had.customer) {
      s.riderProfile.full_name = s.customerProfile.full_name;
      s.riderProfile.phone = s.customerProfile.phone;
    }
    out = authOut(s, "rider");
    setDemoRole("rider");
  } else if (path === "/auth/become-customer/") {
    const had = s.accounts ? { ...s.accounts } : hintedAccounts();
    const hadCustomer = had.customer;
    had.customer = true;
    s.accounts = had;
    if (!hadCustomer) {
      s.customerProfile.full_name = s.riderProfile.full_name;
      s.customerProfile.phone = s.riderProfile.phone;
    }
    out = authOut(s, "customer");
    setDemoRole("customer");
  } else if (path === "/auth/me/") out = me(s);
  else if (path === "/profile/") {
    const a = s.accounts ?? hintedAccounts();
    const asked = query.as === "rider" || query.as === "customer" ? query.as : roleHint === "rider" ? "rider" : "customer";
    let isRider = asked === "rider";
    if (isRider && !a.rider && a.customer) isRider = false;
    if (!isRider && !a.customer && a.rider) isRider = true;
    if (M === "PATCH") {
      const target = (isRider ? s.riderProfile : s.customerProfile) as Record<string, unknown>;
      for (const [k, v] of Object.entries(b)) if (k !== "profile_photo") target[k] = v;
      if (isRider && b.profile_photo) s.riderProfile.photo_url = DEMO_PHOTO;
      if (isRider) syncProfile(s);
    }
    if (isRider) syncProfile(s);
    out = isRider ? s.riderProfile : s.customerProfile;
  } else if (path === "/places/search/") {
    const q = String(query.q || "").toLowerCase();
    const saved: T.PlaceResult[] = s.places.map((p) => ({ source: "saved", id: p.id, name: p.name, address: p.address, landmark: p.landmark, directions: p.directions, ghana_post_gps: p.ghana_post_gps, lat: p.lat, lng: p.lng }));
    out = { results: [...saved, ...LANDMARKS].filter((p) => !q || `${p.name} ${p.address} ${p.ghana_post_gps}`.toLowerCase().includes(q)).slice(0, 12) };
  } else if (path === "/geo/autocomplete/") {
    const q = String(query.q || "").toLowerCase().trim();
    const googleHits: T.PlaceResult[] = !q || q.length < 2 ? [] : GOOGLE_PLACES.filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(q)).slice(0, 6).map((p) => ({ source: "google" as const, id: p.id, name: p.name, address: p.address, secondary: p.secondary, landmark: p.name, directions: "", ghana_post_gps: "", lat: null, lng: null }));
    const osmHits: T.PlaceResult[] = !q || q.length < 2 ? [] : OSM_PLACES.filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(q)).slice(0, 6).map((p) => ({ source: "osm" as const, id: encodeOsmPlaceId(p.lat, p.lng, p.address), name: p.name, address: p.address, secondary: p.secondary, landmark: "", directions: "", ghana_post_gps: "", lat: null, lng: null }));
    out = { available: true, results: [...googleHits, ...osmHits].slice(0, 6) };
  } else if ((x = m(/^\/geo\/place\/([^/]+)\/$/))) {
    const id = decodeURIComponent(x[1]!);
    if (id === "ChIJ_details_fail") out = { available: false, place: null };
    else if (id.startsWith("osm:")) {
      const coords = coordsFromOsmId(id);
      out = coords ? { available: true, place: { source: "osm" as const, id, address: "", lat: coords.lat, lng: coords.lng } } : { available: false, place: null };
    } else {
      const p = GOOGLE_PLACES.find((g) => g.id === id);
      out = p ? { available: true, place: { source: "google" as const, id: p.id, address: p.address, lat: p.lat, lng: p.lng } } : fail(404, "We could not find that place.");
    }
  } else if (path === "/geo/reverse/") {
    out = { available: true, name: "Independence Avenue", address: "Independence Ave, Accra", area: "Accra" } satisfies T.GeoReverseResponse;
  } else if (path === "/landmarks/") {
    if (M === "POST") {
      const p = { id: ++s.seq, name: String(b.name || "Saved place"), address: String(b.address || ""), landmark: String(b.landmark || ""), directions: String(b.directions || ""), ghana_post_gps: String(b.ghana_post_gps || ""), lat: Number(b.lat), lng: Number(b.lng), is_default: false };
      s.places.push(p);
      out = p;
    } else out = s.places;
  } else if ((x = m(/^\/landmarks\/(\d+)\/$/))) {
    s.places = s.places.filter((p) => p.id !== Number(x![1]));
    out = undefined;
  } else if (path === "/pricing/quote/") out = pricingQuote(s, b);
  else if (path === "/bookings/") {
    if (M === "POST") {
      const stored = s.quotes.find((q) => q.quote_id === String(b.quote_id || ""));
      if (!stored || Date.parse(stored.expires_at) <= now()) fail(400, "This fare quote has expired. Please get a new one.", "quote_expired");
      const service = (stored.service_type === "waste" ? "waste-bin" : stored.service_type) as T.ServiceKey;
      const pickup = (b.pickup ?? {}) as { address?: string; lat?: number; lng?: number; landmark?: string; directions?: string };
      const dropoff = (b.dropoff ?? {}) as { address?: string; lat?: number; lng?: number };
      const stops = (Array.isArray(b.stops) ? b.stops : []) as T.StopInput[];
      if (service === "parcel" && stops.some((x) => !x.contact_name || !x.contact_phone)) fail(400, "Add a receiver name and phone for every parcel stop.", "stop_contact_required");
      const bk = seedBooking({
        service_type: service,
        status: b.scheduled_for ? "scheduled" : "pending",
        total: Number(stored.total),
        min: 0,
        payment_method: String(b.payment_method) as T.PaymentMethod,
        pickup: { address: String(pickup.address || "Pickup"), lat: Number(pickup.lat ?? stored.pickup.lat), lng: Number(pickup.lng ?? stored.pickup.lng), landmark: String(b.pickup_landmark || pickup.landmark || ""), directions: String(b.pickup_directions || pickup.directions || "") },
        ...(service === "waste-bin" || !stored.dropoff ? {} : { destination: { address: String(dropoff.address || "Drop-off"), lat: Number(dropoff.lat ?? stored.dropoff.lat), lng: Number(dropoff.lng ?? stored.dropoff.lng) } }),
        details: service === "parcel" ? { weight_kg: b.weight_kg, size: b.size } : {},
      });
      bk.rider_info = null;
      bk.rider_id = null;
      bk.customer_rating = null;
      bk.completed_at = null;
      bk.trip_started = false;
      bk.handover_verified = false;
      bk.passenger_name = String(b.passenger_name || "");
      bk.recipient_name = String(b.recipient_name || "");
      if (service === "waste-bin") {
        const desc = normaliseWasteDescription(String(b.waste_description || ""));
        const descErr = wasteDescriptionError(desc);
        if (descErr) fail(400, descErr, "waste_description_invalid");
        const picked = String(b.waste_category || stored.waste_category || "").trim();
        const category = picked && isWasteCategory(picked) ? picked : inferWasteCategory(desc);
        bk.waste_description = desc;
        bk.waste_category = category;
        bk.details = { waste_description: desc, waste_category: category };
        bk.destination = null;
        bk.loading_proof = null;
        bk.disposal_proof = null;
        bk.disposal_proofs = [];
      }
      bk.scheduled_for = b.scheduled_for ? String(b.scheduled_for) : null;
      bk.stops = makeStops(service, stops);
      bk.fare_breakdown = { currency: "GHS", lines: [{ key: "base", label: "Base fare", amount: stored.breakdown.base_fare }, { key: "distance", label: "Distance", amount: stored.breakdown.distance_charge }, { key: "time", label: "Time", amount: stored.breakdown.time_charge }], total: stored.total, tip: "0.00", amount_due: stored.total, card_fee: { key: "card_processing_fee", label: "Card processing fee", amount: "0.00" }, amount_due_by_card: stored.total };
      if (b.promo_code && String(b.promo_code) === s.savedPromo) s.savedPromo = "";
      bk.start_pin = String(Math.floor(1000 + Math.random() * 8999));
      if (service === "parcel") bk.handover_pin = String(Math.floor(1000 + Math.random() * 8999));
      bk._created = now();
      bk._sim = !b.scheduled_for;
      bk.created_at = iso();
      s.bookings.unshift(bk);
      notice(s, "Booking received", `We're finding you a rider for ${bk.reference}.`, "booking.created");
      out = strip(bk);
    } else out = s.bookings.map(strip);
  } else if ((x = m(/^\/bookings\/([^/]+)\/(.*)$/))) {
    const id = x[1]!;
    const action = x[2]!;
    const bk = s.bookings.find((y) => y.id === id) ?? s.riderJobs.find((y) => y.id === id);
    if (!bk) fail(404, "Booking not found.");
    if (action === "loading-proof/file/" || action === "disposal-proof/file/") {
      const key = `/bookings/${id}/${action}`;
      const data = s.proofFiles[key];
      if (!data) fail(404, "Photo not found.");
      out = dataUrlToBlob(data);
      save();
      return out as R;
    }
    if (action === "loading-proof/") {
      if (M !== "POST") fail(405, "Use POST to send the loading photo.");
      if (bk.service_type !== "waste-bin") fail(400, "Loading photos are only for waste pickups.", "not_waste");
      if (!["accepted", "en-route", "arrived"].includes(bk.status)) fail(400, "Arrive at the pickup before you photograph the load.", "pickup_not_ready");
      proofPhotoProblem(b.photo);
      const coords = proofCoords(b);
      const photo = b.photo as File;
      const dataUrl = await fileToDataUrl(photo);
      const path = `/bookings/${id}/loading-proof/file/`;
      s.proofFiles[path] = dataUrl;
      const proof: T.WasteProof = {
        id: ++s.seq,
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy_m: coords.accuracy_m,
        captured_at: coords.captured_at,
        created_at: iso(),
        photo_url: path,
        flags: [],
      };
      bk.loading_proof = proof;
      bk.status = "collected";
      bk.trip_started = true;
      bk.status_message = "Collected";
      const trip = ensureWasteTrip(s, bk);
      const job = trip.jobs.find((item) => item.id === bk.id);
      if (job) {
        job.status = "collected";
        job.status_message = "Collected";
        job.loading_proof = proof;
      }
      trip.locked = false;
      trip.can_accept_jobs = true;
      mirrorBooking(s, bk);
      out = trip;
      save();
      return out as R;
    }
    const sa = action.match(/^stops\/(\d+)\/(arrive|complete)\/$/);
    if (sa) {
      const order = Number(sa[1]);
      const st = bk.stops.find((y) => y.order === order);
      if (!st) fail(404, "Stop not found.");
      if (bk.status !== "arrived" || !bk.trip_started) fail(400, "Start the trip with the customer's PIN first.", "trip_not_started");
      const next = bk.stops.find((y) => y.status !== "done");
      if (!next || next.order !== order) fail(400, `Go to stop ${next?.order ?? "–"} first.`, "stop_out_of_order");
      if (sa[2] === "arrive") {
        st.status = "arrived";
        st.arrived_at = iso();
      } else {
        if (st.status !== "arrived") fail(400, "Mark that you've arrived at this stop first.", "stop_not_arrived");
        if (st.needs_pin && String(b.pin ?? "") !== st.handover_pin) fail(400, `Incorrect PIN for stop ${order}.`, "invalid_pin");
        st.status = "done";
        st.completed_at = iso();
      }
      out = hidePins(strip(bk));
      save();
      return out as R;
    }
    switch (action) {
      case "":
        out = roleHint === "rider" ? hidePins(strip(bk)) : strip(bk);
        break;
      case "tracking/":
        if (!["pending", "accepted", "en-route", "arrived", "scheduled"].includes(bk.status)) fail(409, "This booking is no longer in progress.");
        out = bk.tracking;
        break;
      case "cancel/":
        bk.status = "cancelled";
        bk._sim = false;
        bk.cancellation_reason = String(b.reason || "");
        out = strip(bk);
        break;
      case "rate/":
        if (roleHint === "rider") bk.rider_rating = Number(b.rating);
        else {
          bk.customer_rating = Number(b.rating);
          bk.tip_amount = money(Number(b.tip || 0));
        }
        out = strip(bk);
        break;
      case "pay/":
        out = intent(bk.total_fare ?? "0.00", b.method === "card" ? "card" : "momo", "trip");
        bk.payment_status = b.method === "card" && b.saved_card_id ? "paid" : "awaiting_customer";
        if (b.method === "card" && b.saved_card_id) (out as T.PaymentIntent).status = "success";
        break;
      case "share/":
        out = { share_url: `${location.origin}/track/demo-${id}`, token: `demo-${id}`, signed_token: "demo", expires_at: iso(now() + 6 * 3600000) };
        break;
      case "share/revoke/":
        out = { detail: "Tracking link revoked." };
        break;
      case "sos/":
        notice(s, "SOS sent", "Rydnow safety team and your emergency contacts have been alerted.", "sos.opened");
        out = { id: ++s.seq, booking: id, reference: bk.reference, role: roleHint, status: "open", created_at: iso() };
        break;
      case "chat/": {
        const list = (s.chats[id] ??= [{ id: 1, sender: 7, body: "Hello, I'm on my way. I'll be there in about 5 minutes.", created_at: ago(1) }]);
        if (M === "POST") {
          const msg = { id: ++s.seq, sender: roleHint === "rider" ? 7 : 3, body: String(b.body || ""), created_at: iso() };
          list.push(msg);
          out = msg;
        } else out = list;
        break;
      }
      case "call/":
        out = { id: ++s.seq, status: "ready", provider: "stub", customer_proxy: "+233 30 000 0000", rider_proxy: "+233 30 000 0001" };
        break;
      case "en-route/":
        bk.status = "en-route";
        out = strip(bk);
        break;
      case "arrive/":
        bk.status = "arrived";
        out = strip(bk);
        break;
      case "start/":
        if (String(b.pin) !== bk.start_pin) fail(400, "Incorrect PIN. Ask the customer to check the PIN in their app.", "invalid_pin");
        bk.trip_started = true;
        out = strip(bk);
        break;
      case "confirm-delivery/":
        if (bk.stops.some((y) => y.status !== "done")) fail(400, "Finish every stop first.", "stops_pending");
        if (String(b.pin) !== bk.handover_pin) fail(400, "Incorrect delivery PIN.", "invalid_pin");
        bk.handover_verified = true;
        out = strip(bk);
        break;
      case "complete/": {
        if (!bk.trip_started) fail(400, "Confirm the customer's start PIN first.");
        if (bk.stops.some((y) => y.status !== "done")) fail(400, "Finish every stop first.", "stops_pending");
        bk.status = "completed";
        bk.payment_status = "paid";
        bk.completed_at = iso();
        const fare = Number(bk.total_fare);
        const earn = fare * 0.85;
        bk.rider_earnings = money(earn);
        bk.platform_fee = money(fare - earn);
        if (bk.payment_method === "cash") s.riderWallet -= fare - earn;
        else s.riderWallet += earn;
        s.riderTx.unshift({ id: ++s.seq, reference: `WT-${s.seq}`, type: bk.payment_method === "cash" ? "commission" : "earning", direction: bk.payment_method === "cash" ? "debit" : "credit", amount: money(bk.payment_method === "cash" ? fare - earn : earn), balance_after: money(s.riderWallet), description: `Trip ${bk.reference}`, booking_ref: bk.reference, created_at: iso() });
        s.goals[0]!.trips_done += 1;
        const eligible = s.riderWallet >= 50;
        out = { reference: bk.reference, status: "completed", payment_status: "paid", payment_method: bk.payment_method, total_fare: bk.total_fare, rider_earnings: bk.rider_earnings, platform_fee: bk.platform_fee, commission_rate: "15.00", rider_wallet: { balance: money(s.riderWallet), required_deposit: "50.00", job_eligible: eligible, issues: eligible ? [] : ["balance_below_minimum"], shortfall: money(Math.max(0, 50 - s.riderWallet)) }, fare_breakdown: bk.fare_breakdown } satisfies T.Receipt;
        break;
      }
      default:
        fail(404, "Not found.");
    }
  } else if ((x = m(/^\/track\/(.+)\/$/))) {
    const bk = s.bookings.find((y) => `demo-${y.id}` === decodeURIComponent(x![1]!)) ?? s.bookings[0];
    if (!bk) fail(404, "This tracking link is invalid, expired or has been revoked.");
    out = { reference: bk.reference, service_type: bk.service_type, status: bk.status, status_message: "", pickup_landmark: bk.pickup.landmark, pickup_area: "East Legon", destination_area: "Osu", stops: bk.stops.map((y) => ({ order: y.order, area: y.address.split(",")[0], status: y.status })), rider: bk.tracking.rider ? { first_name: "Kofi", lat: bk.tracking.rider.lat, lng: bk.tracking.rider.lng, eta_minutes: bk.tracking.rider.eta_minutes } : null };
  } else if ((x = m(/^\/payments\/charges\/(.+)\/(verify|submit)\/$/))) out = { ...intent("0.00", "momo", "x"), reference: decodeURIComponent(x[1]!), status: "success", display_text: "" };
  else if (path === "/customer/nearby-riders/") {
    // Sample nearby motorbike riders around the customer; they drift slowly so the map animates.
    const lat = Number(query.lat ?? ACCRA.lat);
    const lng = Number(query.lng ?? ACCRA.lng);
    const t = Date.now() / 1000;
    const seeds = [
      { key: "demo-nb-1", dlat: 0.0042, dlng: 0.0031, heading: 215 },
      { key: "demo-nb-2", dlat: -0.0035, dlng: 0.0052, heading: 40 },
      { key: "demo-nb-3", dlat: 0.0061, dlng: -0.0044, heading: 120 },
      { key: "demo-nb-4", dlat: -0.0058, dlng: -0.0027, heading: 300 },
      { key: "demo-nb-5", dlat: 0.0015, dlng: -0.0072, heading: 80 },
    ];
    const riders = seeds.map((r, i) => {
      const phase = t / 25 + i * 1.3;
      return {
        key: r.key,
        lat: Math.round((lat + r.dlat + Math.sin(phase) * 0.0006) * 1e5) / 1e5,
        lng: Math.round((lng + r.dlng + Math.cos(phase) * 0.0006) * 1e5) / 1e5,
        heading: Math.round((r.heading + Math.sin(phase) * 25 + 360) % 360),
        vehicle_type: "motorbike",
        distance_km: Math.round(Math.hypot(r.dlat, r.dlng) * 111 * 10) / 10,
      };
    });
    out = { count: riders.length, radius_km: 8, riders, updated_at: new Date().toISOString() };
  }
  else if (path === "/customer/wallet/") out = { balance: money(s.wallet), withdrawable_balance: money(s.wallet), bonus_credit: "5.00", currency: "GHS" };
  else if (path === "/customer/wallet/transactions/") out = { results: s.tx };
  else if (path === "/customer/wallet/deposits/") {
    const amt = money(Number(b.amount));
    out = intent(amt, b.method === "card" ? "card" : "momo", "customer_deposit");
    if (b.method !== "card" || b.saved_card_id) {
      s.wallet += Number(amt);
      s.tx.unshift({ id: ++s.seq, reference: `CWT-${s.seq}`, type: "deposit", amount: amt, balance_after: money(s.wallet), description: b.method === "card" ? "Top-up by saved card" : "Top-up by Mobile Money", created_at: iso(), status: "completed" });
      if (b.saved_card_id) (out as T.PaymentIntent).status = "success";
    }
  } else if (path === "/customer/cards/") out = M === "POST" ? intent(CONFIG.card_save_charge_amount, "card", "card_save") : s.cards;
  else if ((x = m(/^\/customer\/cards\/(\d+)\/default\/$/))) {
    s.cards.forEach((c) => (c.is_default = c.id === Number(x![1])));
    out = s.cards.find((c) => c.id === Number(x![1]));
  } else if ((x = m(/^\/customer\/cards\/(\d+)\/$/))) {
    s.cards = s.cards.filter((c) => c.id !== Number(x![1]));
    out = undefined;
  } else if (path === "/emergency-contacts/") {
    if (M === "POST") {
      const c = { id: ++s.seq, name: String(b.name), phone: String(b.phone), relationship: String(b.relationship || ""), is_primary: !!b.is_primary };
      s.contacts.push(c);
      out = c;
    } else out = s.contacts;
  } else if ((x = m(/^\/emergency-contacts\/(\d+)\/$/))) {
    s.contacts = s.contacts.filter((c) => c.id !== Number(x![1]));
    out = undefined;
  } else if (path === "/recurring-bookings/") {
    if (M === "POST") {
      const r = { id: ++s.seq, status: b.activate ? "active" : "draft", skipped_dates: [], next_booking_date: new Date(now() + 86400000).toISOString().slice(0, 10), end_date: null, day_of_month: null, weekdays: "", pickup_time: null, pickup_landmark: "", destination_address: "", destination_lat: null, destination_lng: null, passenger_name: "", passenger_phone: "", notes: "", ...b } as unknown as T.Recurring;
      s.recurring.push(r);
      out = r;
    } else out = s.recurring;
  } else if ((x = m(/^\/recurring-bookings\/(\d+)\/(\w+)\/$/))) {
    const r = s.recurring.find((y) => y.id === Number(x![1]));
    if (!r) fail(404, "Not found.");
    r.status = x[2] === "pause" ? "paused" : "active";
    out = r;
  } else if (path === "/promos/") out = promoList(s);
  else if (path === "/promos/saved/") {
    if (M === "DELETE") {
      s.savedPromo = "";
      out = undefined;
    } else {
      const p = findPromo(String(b.code || ""));
      if (!p) fail(400, "That promo code isn't valid.", "invalid_promo");
      s.savedPromo = p.code;
      out = { saved_code: p.code, saved: { ...p, is_saved: true } };
    }
  } else if (path === "/referrals/me/") out = { made: [{ id: 1, referrer: 3, referee: 9, referrer_kind: "customer", status: "rewarded", referrer_bonus: "10.00", referee_bonus: "5.00", rewarded_at: ago(60 * 24), created_at: ago(60 * 48) }, { id: 2, referrer: 3, referee: 10, referrer_kind: "customer", status: "pending", referrer_bonus: "10.00", referee_bonus: "5.00", rewarded_at: null, created_at: ago(60 * 5) }], received: [], my_code: roleHint === "rider" ? s.riderProfile.rider_code : s.customerProfile.referral_code, referrer_bonus: "10.00", referee_bonus: "5.00" };
  else if (path === "/referrals/apply/") {
    if (s.referralApplied) fail(400, "You have already used a referral code.");
    s.referralApplied = true;
    out = { id: ++s.seq, referrer: 1, referee: 3, referrer_kind: "customer", status: "pending", referrer_bonus: "10.00", referee_bonus: "5.00", rewarded_at: null, created_at: iso() };
  } else if (path === "/business/") {
    if (M === "POST") {
      const biz = { id: ++s.seq, account_number: `BIZ-${s.seq}`, status: "pending", tier: "standard", billing_mode: "monthly_invoice", payment_terms_days: 30, credit_limit: "0.00", outstanding: "0.00", contact_person: "", email: "", phone_number: "", address: "", city: "", billing_email: "", business_name: "", ...b } as T.Business;
      s.businesses.push(biz);
      out = biz;
    } else out = s.businesses;
  } else if ((x = m(/^\/business\/(\d+)\/invoices\/$/))) out = [];
  else if (path === "/waste/sites/") {
    if (M === "POST") {
      const site = { id: ++s.seq, business: null, customer: 3, units: [], city: "", landmark: "", digital_address: "", latitude: null, longitude: null, is_multi_unit: false, notes: "", ...b } as unknown as T.WasteSite;
      s.sites.push(site);
      out = site;
    } else out = s.sites;
  } else if ((x = m(/^\/waste\/sites\/(\d+)\/units\/$/))) {
    const site = s.sites.find((y) => y.id === Number(x![1]));
    if (!site) fail(404, "Not found.");
    const u = { id: ++s.seq, label: String(b.label), contact_name: String(b.contact_name || ""), contact_phone: String(b.contact_phone || ""), notes: "" };
    site.units.push(u);
    out = u;
  } else if (path === "/support/tickets/") {
    if (M === "POST") {
      const t = { id: ++s.seq, reference: `SUP-${s.seq}`, category: String(b.category), subject: String(b.subject), status: "open", sla_due_at: iso(now() + 8 * 3600000), assigned_to: null, refund: null, resolution: "", created_at: iso(), messages: [{ id: 1, author: 3, body: String(b.body || ""), created_at: iso() }] };
      s.tickets.unshift(t);
      out = t;
    } else out = s.tickets.map(({ messages, ...t }) => (void messages, t));
  } else if ((x = m(/^\/support\/tickets\/(\d+)\/(messages\/)?$/))) {
    const t = s.tickets.find((y) => y.id === Number(x![1]));
    if (!t) fail(404, "Not found.");
    if (x[2]) {
      const msg = { id: ++s.seq, author: 3, body: String(b.body), created_at: iso() };
      t.messages = [...(t.messages ?? []), msg];
      out = msg;
    } else out = t;
  } else if (path === "/notifications/") out = { results: query.unread ? s.notices.filter((n) => !n.is_read) : s.notices, unread_count: s.notices.filter((n) => !n.is_read).length };
  else if (path === "/notifications/mark-read/") {
    let c = 0;
    s.notices.forEach((n) => {
      if (!n.is_read && (b.all || (b.ids as number[] | undefined)?.includes(n.id))) {
        n.is_read = true;
        c++;
      }
    });
    out = { marked: c };
  } else if (path === "/notifications/preferences/") {
    if (M === "PATCH") Object.assign(s.prefs, b);
    out = s.prefs;
  }
  // ---------------- rider
  else if (path === "/rider/status/" || path === "/rider/onboarding/") out = path === "/rider/onboarding/" ? onboardingOf(s) : riderStatus(s);
  else if (path === "/rider/me/") out = { ...riderStatus(s), full_name: s.riderProfile.full_name };
  else if (path === "/rider/requirements/") {
    const cards = serviceCards({
      documents: s.docs.map((d) => ({ id: d.id, document_type: d.document_type, status: d.status, notes: d.notes, expiry_date: d.expiry_date, uploaded_at: d.uploaded_at })),
      qualifications: Object.entries(s.quals).map(([service, q]) => ({ id: q.id, service, status: q.status, rejected_reason: q.reason })),
    });
    out = {
      services: cards.map((c) => ({
        service: c.service,
        name: c.name,
        qualification: c.qualification_id ? { id: c.qualification_id, status: c.qualification_status, notes: c.reason, rejected_reason: c.reason } : null,
        documents: c.documents,
      })),
      document_types: Object.entries(DOC_LABEL).map(([key, label]) => ({ key, label })),
    } satisfies T.Requirements;
  } else if (path === "/rider/documents/") {
    if (M === "POST") {
      const type = String(b.document_type || "");
      if (!DOC_LABEL[type]) fail(400, "Choose one of the listed documents.", "file_type_invalid");
      const file = b.file as File | undefined;
      if (file && typeof file === "object" && "size" in file) {
        if (!file.size) fail(400, "That file is empty.", "file_empty");
        if (file.size > 5 * 1024 * 1024) fail(400, "File too large. Maximum size is 5 MB.", "file_too_large");
        const name = String(file.name || "");
        const typeOk = /\.(jpe?g|png|pdf|webp)$/i.test(name) || ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(String(file.type || ""));
        if (name && !typeOk) fail(400, "Please choose a JPG, PNG, or PDF.", "file_type_invalid");
      }
      if (s.docs.some((d) => d.document_type === type && d.status === "pending")) fail(400, "That document is already waiting for review.", "document_pending");
      const d = { id: ++s.seq, document_type: type, file: `/api/rider/documents/${s.seq}/file/`, document_number: String(b.document_number || "").toUpperCase(), expiry_date: (b.expiry_date as string) || null, status: "pending", notes: "", uploaded_at: iso() };
      s.docs.push(d);
      out = d;
    } else out = s.docs;
  } else if (path === "/rider/qualifications/") {
    if (M === "GET") out = Object.keys(s.quals).map((svc) => qualObject(s, svc));
    else {
      const svc = String(b.service || "");
      if (!SERVICE_DOCUMENTS[svc]) fail(400, "Choose okada, parcel, or waste.");
      s.quals[svc] ??= { id: ++s.seq, status: "pending", reason: "" };
      out = qualObject(s, svc);
    }
  } else if ((x = m(/^\/rider\/qualifications\/(\d+)\/resubmit\/$/))) {
    const found = Object.entries(s.quals).find(([, q]) => q.id === Number(x![1]));
    if (!found) fail(404, "That application was not found.");
    if (found[1].status !== "rejected" && found[1].status !== "expired") fail(400, "Only a rejected or expired application can be sent again.", "not_submittable");
    found[1].status = "pending";
    found[1].reason = "";
    out = qualObject(s, found[0]);
  } else if (path === "/rider/submit-review/") {
    const v = verificationOf(s);
    if (v !== "pending" && v !== "rejected") fail(400, "Submit for review is only available while your account is pending or was rejected.", "not_submittable");
    const docs = onboardingOf(s).steps.find((st) => st.key === "documents");
    if (docs?.status === "rejected") fail(400, docs.reason || "A document was rejected.", "documents_rejected");
    if (docs?.status !== "pending" && docs?.status !== "approved") fail(400, docs?.reason || "Upload the required documents first.", "documents_incomplete");
    if (!s.accounts) s.accounts = { customer: false, rider: true, riderStatus: "under_review" };
    else s.accounts.riderStatus = "under_review";
    out = { verification_status: "under_review", submitted_at: iso() };
  }
  else if (path === "/rider/selfie-check/") {
    if (M === "POST") {
      s.selfieAt = now();
      out = { id: ++s.seq, status: "passed" };
    } else out = { required: now() - s.selfieAt > 24 * 3600000, latest: { id: 1, status: "passed", score: "0.97", provider: "stub", created_at: iso(s.selfieAt) } };
  } else if (path === "/rider/go-online/") {
    const block = onboardingOf(s).blockers[0];
    if (block) fail(400, block.message, block.code);
    if (now() - s.selfieAt > 24 * 3600 * 1000) fail(400, "Take a quick selfie before you go online.", "selfie_required");
    s.riderOnline = true;
    s.onlineAt = now();
    out = { is_online: true, online_since: iso() };
  } else if (path === "/rider/go-offline/") {
    if (tripLocksShift(s.wasteTrip)) fail(400, "You still have waste on the tricycle. Submit the disposal photo before you end your shift.", "collector_disposal_pending");
    s.riderOnline = false;
    s.offer = null;
    out = { is_online: false };
  } else if ((x = m(/^\/rider\/jobs\/([^/]+)\/loading-proof\/$/))) {
    const id = x[1]!;
    const bk = s.bookings.find((y) => y.id === id) ?? s.riderJobs.find((y) => y.id === id);
    if (!bk) fail(404, "Booking not found.");
    if (bk.service_type !== "waste-bin") fail(400, "Loading photos are only for waste pickups.", "not_waste");
    if (!["accepted", "en-route", "arrived"].includes(bk.status)) fail(400, "Arrive at the pickup before you photograph the load.", "not_ready_to_load");
    proofPhotoProblem(b.photo);
    const coords = proofCoords(b);
    const dataUrl = await fileToDataUrl(b.photo as File);
    const photoPath = `/bookings/${id}/loading-proof/file/`;
    s.proofFiles[photoPath] = dataUrl;
    bk.loading_proof = { id: ++s.seq, latitude: coords.latitude, longitude: coords.longitude, accuracy_m: coords.accuracy_m, captured_at: b.captured_at ? String(b.captured_at) : null, created_at: iso(), photo_url: photoPath, flags: [] };
    bk.status = "collected";
    bk.trip_started = true;
    bk.status_message = "Collected";
    const trip = ensureWasteTrip(s, bk);
    const job = trip.jobs.find((item) => item.id === bk.id);
    if (job) {
      job.status = "collected";
      job.loading_proof = bk.loading_proof;
    }
    trip.can_accept_jobs = true;
    trip.locked = false;
    mirrorBooking(s, bk);
    out = trip;
  } else if (path === "/rider/trips/current/") {
    if (!s.wasteTrip || ["complete", "completed"].includes(String(s.wasteTrip.status))) fail(404, "No open waste trip.", "no_open_trip");
    out = s.wasteTrip;
  } else if (path === "/rider/trips/current/full/") {
    const trip = s.wasteTrip;
    if (!trip) fail(400, "Collect a load before you head to disposal.");
    const collected = trip.jobs.filter((job) => job.status === "collected");
    if (!collected.length) fail(400, "Load the waste you're collecting before you head to disposal.");
    const stillOpen = trip.jobs.some((job) => ["accepted", "en-route", "arrived"].includes(job.status));
    if (stillOpen) fail(400, "Finish loading the current pickup before you head to disposal.");
    trip.status = "en_route_to_disposal";
    trip.full_at = iso();
    trip.offers_paused = true;
    trip.locked = true;
    trip.can_accept_jobs = false;
    trip.message = "You are en route to disposal — new jobs are currently paused.";
    s.offer = null;
    out = trip;
  } else if (path === "/rider/trips/current/disposal-proof/") {
    const trip = s.wasteTrip;
    if (!trip || !["en_route_to_disposal", "rejected"].includes(String(trip.status))) fail(400, "Head to disposal before you send the photo.", "disposal_not_ready");
    proofPhotoProblem(b.photo);
    const coords = proofCoords(b);
    const dataUrl = await fileToDataUrl(b.photo as File);
    const pickups = trip.jobs
      .map((job) => s.bookings.find((item) => item.id === job.id) ?? s.riderJobs.find((item) => item.id === job.id))
      .filter((job): job is Bk => !!job && job.pickup.lat != null && job.pickup.lng != null)
      .map((job) => ({ lat: job.pickup.lat as number, lng: job.pickup.lng as number }));
    const decision = disposalDecision({
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy_m: coords.accuracy_m,
      captured_at: typeof b.captured_at === "string" ? b.captured_at : null,
      now: now(),
      pickups,
      sites: [],
    });
    const proofPath = "/rider/waste-trip/disposal-proof/file/";
    s.proofFiles[proofPath] = dataUrl;
    const proof: T.WasteProof = {
      id: ++s.seq,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy_m: coords.accuracy_m,
      captured_at: coords.captured_at,
      created_at: iso(),
      photo_url: proofPath,
      flags: decision.flags,
      distance_to_nearest_pickup_m: decision.distance_to_nearest_pickup_m,
      matched_site: decision.matched_site,
      distance_to_site_m: decision.distance_to_site_m,
    };
    trip.disposal_proof = proof;
    trip.matched_site = decision.matched_site;
    if (decision.decision === "valid") {
      trip.status = "complete";
      trip.offers_paused = false;
      trip.locked = false;
      trip.can_accept_jobs = true;
      trip.result = "complete";
      trip.message = "";
      trip.completed_at = iso();
      trip.review_note = "";
      for (const job of trip.jobs) {
        const bk = s.bookings.find((item) => item.id === job.id) ?? s.riderJobs.find((item) => item.id === job.id);
        if (!bk) continue;
        const customerPath = `/bookings/${bk.id}/disposal-proof/file/`;
        s.proofFiles[customerPath] = dataUrl;
        const customerProof: T.WasteProof = { ...proof, photo_url: customerPath };
        bk.status = "completed";
        bk.completed_at = iso();
        bk.disposed_at = trip.completed_at;
        bk.disposal = { at: trip.completed_at, latitude: proof.latitude, longitude: proof.longitude, site_name: decision.matched_site, photo_url: customerPath };
        bk.disposal_proof = customerProof;
        bk.disposal_proofs = [customerProof];
        bk.status_message = "Disposed";
        bk.payment_status = "paid";
        job.status = "completed";
        mirrorBooking(s, bk);
      }
    } else {
      trip.status = "under_review";
      trip.offers_paused = true;
      trip.locked = true;
      trip.can_accept_jobs = false;
      trip.result = "under_review";
      trip.message = "Your disposal photo is with the office. New jobs stay paused until it is approved.";
      trip.review_note = "";
    }
    out = trip;
  } else if (path === "/rider/waste-trip/disposal-proof/file/") {
    const data = s.proofFiles["/rider/waste-trip/disposal-proof/file/"];
    if (!data) fail(404, "Photo not found.");
    out = dataUrlToBlob(data);
    save();
    return out as R;
  } else if (path === "/rider/location/") out = { ok: true };
  else if (path === "/rider/offers/") out = s.offer ? [{ ...s.offer, seconds_left: Math.max(0, Math.round((new Date(s.offer.expires_at).getTime() - now()) / 1000)) }] : [];
  else if ((x = m(/^\/rider\/offers\/(\d+)\/(accept|decline)\/$/))) {
    const o = s.offer;
    if (!o || o.id !== Number(x[1])) fail(400, "This job is no longer available.", "offer_expired");
    if (x[2] === "accept") {
      if (offersPaused(s.wasteTrip)) fail(400, "You are en route to disposal — new jobs are currently paused.", "collector_disposal_pending");
      const block = onboardingOf(s).blockers[0];
      if (block) fail(400, block.message, block.code);
      const q = s.quals[o.service_type];
      if (!q || q.status !== "approved") fail(400, `You are not approved for ${o.service_type === "waste-bin" ? "waste" : o.service_type} trips, so you can't accept this job.`, "service_not_approved");
    }
    s.offer = null;
    if (x[2] === "decline") {
      s.offerCooldown = now() + 5000;
      out = { detail: "Offer declined." };
    } else {
      const job = seedBooking({ id: o.booking_id, reference: o.reference, service_type: o.service_type, status: "accepted", total: Number(o.fare), min: 0, payment_method: o.payment_method as T.PaymentMethod, pickup: { address: o.pickup, lat: o.pickup_lat, lng: o.pickup_lng, landmark: o.pickup_landmark, directions: "Customer is waiting by the main entrance" }, destination: { address: o.destination, lat: o.destination_lat, lng: o.destination_lng } });
      job.trip_started = false;
      job.handover_verified = false;
      job.completed_at = null;
      job.customer_rating = null;
      job.rider_info = null;
      job.customer_info = { first_name: "Abena", rating: 4.7 };
      job.rider_earnings = (Number(o.fare) * 0.85).toFixed(2);
      job.platform_fee = (Number(o.fare) * 0.15).toFixed(2);
      job.recipient_name = o.service_type === "parcel" ? "Kwame Boateng" : "";
      job.start_pin = "4821";
      job.handover_pin = o.service_type === "parcel" ? "7390" : undefined;
      job.stops = makeStops(o.service_type, (o.stops ?? []).map((y, i) => ({ ...y, contact_name: o.service_type === "parcel" ? ["Esi Mensah", "Yaw Darko", "Akua"][i] : "", contact_phone: o.service_type === "parcel" ? `+23324555010${i}` : "", note: i === 0 ? "Wait by the main gate" : "" })));
      job.stops.forEach((y, i) => { if (y.needs_pin) y.handover_pin = ["2468", "1357", "9753"][i]; });
      if (job.stops.length) job.stop_fee = money(2 * job.stops.length);
      if (o.service_type === "waste-bin") {
        job.waste_description = String(o.details?.waste_description || "Household waste");
        job.waste_category = String(o.details?.waste_category || "household");
        job.destination = null;
        ensureWasteTrip(s, job);
      }
      s.riderJobs.unshift(job);
      const { start_pin, handover_pin, ...pub } = hidePins(strip(job));
      void start_pin; void handover_pin;
      out = pub;
    }
  } else if (path === "/rider/jobs/") out = s.riderJobs.filter((j) => ["accepted", "en-route", "arrived"].includes(j.status)).map((j) => { const { start_pin, handover_pin, ...pub } = hidePins(strip(j)); void start_pin; void handover_pin; return pub; });
  else if (path === "/rider/earnings/") {
    const p = String(query.period || "week");
    const mult = p === "day" ? 1 : p === "week" ? 5.6 : 22;
    const gross = 78.3 * mult, bonus = p === "day" ? 0 : 15 * (mult / 5.6), comm = gross * 0.15;
    const startD = new Date();
    if (p === "week") startD.setDate(startD.getDate() - ((startD.getDay() + 6) % 7));
    if (p === "month") startD.setDate(1);
    out = { period: p, start: startD.toISOString(), end: iso(), trips: Math.round(6 * mult), gross_earnings: money(gross), bonuses: money(bonus), commission: money(comm), commission_rate: "15.00", effective_commission_rate: "15.00", net_earnings: money(gross + bonus - comm) } satisfies T.Earnings;
  } else if (path === "/rider/goals/") {
    if (M === "POST") {
      const g = s.goals[0]!;
      if (b.target_trips) g.target_trips = Number(b.target_trips);
      out = g;
    } else out = s.goals;
  } else if (path === "/rider/statements/") {
    if (query.as) out = new Blob([query.as === "csv" ? "# DEMO DATA\ndate,reference,service,fare,earnings\n2026-12-01,RYD-482911,okada,20.00,17.00\n" : "%PDF-1.4\n% DEMO DATA\n"], { type: query.as === "csv" ? "text/csv" : "application/pdf" });
    else out = { year: Number(query.year), month: Number(query.month), trips: 131, gross_earnings: "1712.40", bonuses: "60.00", commission: "256.86", net_earnings: "1515.54", csv_url: "", pdf_url: "" } satisfies T.Statement;
  } else if (path === "/rider/tier/") out = { current: "gold", progress: { completed_trips: 1284, rating_average: 4.9, acceptance_rate: 94 }, rules: [{ code: "standard", label: "Bronze", min_trips: 0, min_rating: "0", min_acceptance: "0", rank: 0 }, { code: "silver", label: "Silver", min_trips: 200, min_rating: "4.5", min_acceptance: "0.70", rank: 1 }, { code: "gold", label: "Gold", min_trips: 800, min_rating: "4.7", min_acceptance: "0.85", rank: 2 }, { code: "platinum", label: "Platinum", min_trips: 2000, min_rating: "4.85", min_acceptance: "0.90", rank: 3 }], note: "Tiers give badges and job priority. Every rider pays the same Rydnow fee." } satisfies T.Tier;
  else if (path === "/rider/ratings/") out = { rating_average: 4.9, rating_count: 1102, distribution: { "5": 968, "4": 104, "3": 21, "2": 6, "1": 3 }, results: [{ reference: "RYD-482911", service_type: "okada", rating: 5, comment: "Very safe rider, helmet provided. Thank you!", tip: "5.00", rated_at: ago(60 * 26) }, { reference: "RYD-771020", service_type: "parcel", rating: 5, comment: "Parcel arrived fast.", tip: "0.00", rated_at: ago(60 * 50) }, { reference: "RYD-103944", service_type: "okada", rating: 4, comment: "", tip: "0.00", rated_at: ago(60 * 80) }] } satisfies T.Ratings;
  else if (path === "/rider/heatmap/") {
    const pts = LANDMARKS.map((l, i) => ({ lat: l.lat!, lng: l.lng!, count: [18, 14, 22, 9, 12, 7, 16][i]! }));
    out = { hours: Number(query.hours || 3), cell_degrees: 0.02, points: pts, total: pts.reduce((a, p) => a + p.count, 0) } satisfies T.Heatmap;
  } else if (path === "/rider/announcements/") out = [{ id: 1, title: "Free helmet check this Saturday", body: "Bring your helmet to the Madina hub between 9am and 1pm for a free safety check and a new visor.", audience: "riders", published_at: ago(60 * 20), service_key: "" }, { id: 2, title: "Christmas demand bonus", body: "Complete 40 trips between 20 and 27 December to earn a GH₵60 bonus. Bonus rules are set by Rydnow and may change.", audience: "riders", published_at: ago(60 * 48), service_key: "okada" }];
  else if (path === "/rider/wallet/summary/") out = { balance: money(s.riderWallet), held_balance: "0.00", withdrawable: money(Math.max(0, s.riderWallet - 50)), currency: "GHS", required_deposit: "50.00", deposit_shortfall: money(Math.max(0, 50 - s.riderWallet)), job_eligible: s.riderWallet >= 50, issues: s.riderWallet >= 50 ? [] : ["balance_below_minimum"], payout_account: s.riderProfile.momo_number_masked, payout_account_last4: s.riderProfile.momo_number_masked.slice(-4), payout_recipient_status: s.riderProfile.momo_number_masked ? "active" : "", is_frozen: false, instant_payout_threshold: "200.00", min_withdrawal: "5.00", max_withdrawal: "1000.00", daily_withdrawal_limit: "1000.00", max_withdrawals_per_day: 3, security_cooldown_hours: 24, deposit_hold_hours: 24, payout_method: "mobile_money", payout_provider: s.riderProfile.momo_network, payout_account_name: s.riderProfile.momo_account_name } satisfies T.RiderWalletSummary;
  else if (path === "/rider/wallet/transactions/") out = { results: s.riderTx };
  else if (path === "/rider/wallet/withdrawals/history/") out = { results: s.withdrawals };
  else if (path === "/rider/wallet/deposits/") {
    const amt = money(Number(b.amount));
    s.riderWallet += Number(amt);
    s.riderTx.unshift({ id: ++s.seq, reference: `WT-${s.seq}`, type: "deposit", direction: "credit", amount: amt, balance_after: money(s.riderWallet), description: "Deposit (Mobile Money)", created_at: iso() });
    out = intent(amt, "momo", "rider_deposit");
  } else if (path === "/rider/wallet/withdrawals/") {
    const amt = Number(b.amount);
    if (amt > s.riderWallet - 50) fail(400, `You can withdraw up to ${money(Math.max(0, s.riderWallet - 50))} GHS now. Your 50.00 security deposit stays protected.`, "insufficient_withdrawable");
    s.riderWallet -= amt;
    const instant = amt <= 200;
    const wd = { id: ++s.seq, reference: `WD-${s.seq}`, amount: money(amt), fee: "0.00", net_amount: money(amt), status: instant ? "completed" : "awaiting_approval", method: "mobile_money", account_name: "Kofi Asante", account_number: "******4987", requested_at: iso(), processed_at: instant ? iso() : null, failure_reason: "" };
    s.withdrawals.unshift(wd);
    s.riderTx.unshift({ id: ++s.seq, reference: wd.reference, type: "withdrawal", direction: "debit", amount: money(amt), balance_after: money(s.riderWallet), description: "Payout to MTN ******4987", created_at: iso() });
    out = wd;
  } else if (path === "/rider/wallet/payout-account/retry/") {
    out = { payout_account: s.riderProfile.momo_number_masked, payout_account_last4: s.riderProfile.momo_number_masked.slice(-4), payout_provider: s.riderProfile.momo_network, payout_account_name: s.riderProfile.momo_account_name, payout_recipient_status: "active", payout_recipient_error: "" };
  } else if (path === "/rider/wallet/payout-account/") {
    const provider = String(b.provider || "");
    const network = provider === "airteltigo" ? "at" : provider === "vodafone" ? "telecel" : provider;
    if (!["mtn", "telecel", "at"].includes(network)) fail(400, "Choose MTN, Telecel, or AirtelTigo.");
    const name = String(b.account_name || "").trim();
    const num = String(b.account_number || "").replace(/\s/g, "");
    if (!name || !num) fail(400, "Add the name on the account and the MoMo number.");
    s.riderProfile.momo_network = network;
    s.riderProfile.momo_account_name = name;
    s.momoNumber = num;
    s.riderProfile.momo_number_masked = `******${num.slice(-4)}`;
    syncProfile(s);
    out = { payout_account: s.riderProfile.momo_number_masked, payout_account_last4: num.slice(-4), payout_provider: network, payout_account_name: name, payout_recipient_status: "active", payout_recipient_error: "" };
  }
  else fail(404, `Demo mode has no data for ${path}`);

  save();
  return out as R;
}

function authOut(s: State, role: "customer" | "rider"): T.AuthResponse {
  const user = me(s);
  return { access: `demo-access-${role}`, refresh: `demo-refresh-${role}`, role, roles: user.roles, user };
}

function me(s: State): T.Me {
  const a = s.accounts ?? hintedAccounts();
  const samePerson = !!(s.accounts && a.customer && a.rider);
  const phone = a.customer ? s.customerProfile.phone : s.riderProfile.phone;
  const verified = a.riderStatus === "verified" || a.riderStatus === "approved";
  const roles: Array<"customer" | "rider"> = [];
  if (a.customer) roles.push("customer");
  if (a.rider) roles.push("rider");
  return {
    id: a.customer ? 3 : 7,
    phone,
    is_staff: false,
    roles,
    customer_profile: a.customer ? { full_name: s.customerProfile.full_name, phone: s.customerProfile.phone, email: s.customerProfile.email } : null,
    rider_profile: a.rider
      ? {
          id: "demo-rider",
          rider_code: s.riderProfile.rider_code,
          full_name: samePerson ? s.customerProfile.full_name : s.riderProfile.full_name,
          phone: samePerson ? phone : s.riderProfile.phone,
          verification_status: verified ? "verified" : a.riderStatus,
          is_online: s.riderOnline,
          is_verified: verified,
        }
      : null,
  };
}
