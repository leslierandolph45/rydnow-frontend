// Typed client for the Rydnow Django API. In demo mode every call is answered by
// src/lib/demo.ts (same response shapes) instead of the network.
import type * as T from "./types";

export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

// Where the browser sends API calls. Set NEXT_PUBLIC_API_URL (e.g. https://rydnow-backend-33m5.onrender.com)
// to call Django directly (it must allow this site in CORS_ALLOWED_ORIGINS). Unset = same-origin
// "/api/..." paths, which next.config.ts rewrites to RYDNOW_API_ORIGIN. NEXT_PUBLIC_* values are
// inlined at BUILD time, so rebuild/redeploy after changing it. Trailing slashes are stripped here;
// paths keep theirs exactly (Django URLs end in "/").
export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");

/** Absolute (or same-origin) URL for an API path such as "/api/auth/login/". */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

/** Fetch a proof photo with the signed-in token. Proof URLs are API paths, never a public file host. */
export async function fetchAuthedBlob(photoUrl: string): Promise<Blob> {
  if (!photoUrl) throw new ApiError(404, "Photo not found.");
  if (/^(data:|blob:)/i.test(photoUrl)) {
    const res = await fetch(photoUrl);
    return res.blob();
  }
  let path = photoUrl;
  if (/^https?:/i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      /* keep the original string */
    }
  }
  path = path.replace(/^\/api/, "");
  if (!path.startsWith("/")) path = `/${path}`;
  return request<Blob>("GET", path, { raw: true });
}

/** Media paths ("/media/...") returned by Django, made absolute when the API is on another origin. */
export function mediaUrl(src: string | null | undefined): string {
  if (!src) return "";
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  return `${API_BASE}${src.startsWith("/") ? "" : "/"}${src}`;
}

const ACCESS_KEY = "rydnow.app.access";
const REFRESH_KEY = "rydnow.app.refresh";
const ROLE_KEY = "rydnow.app.role";

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
  get code(): string {
    const b = this.body as { code?: string } | undefined;
    return (b && typeof b === "object" && typeof b.code === "string" && b.code) || "";
  }
}

function store(): Storage | null {
  if (typeof window === "undefined") return null;
  // localStorage so the installed app keeps people signed in; access tokens are short-lived
  // and refreshed with the rotating refresh token.
  return window.localStorage;
}

export const tokens = {
  get access() {
    return store()?.getItem(ACCESS_KEY) ?? null;
  },
  get refresh() {
    return store()?.getItem(REFRESH_KEY) ?? null;
  },
  get role(): T.Role | null {
    return (store()?.getItem(ROLE_KEY) as T.Role | null) ?? null;
  },
  set(access: string, refresh?: string, role?: string) {
    store()?.setItem(ACCESS_KEY, access);
    if (refresh) store()?.setItem(REFRESH_KEY, refresh);
    if (role) store()?.setItem(ROLE_KEY, role);
  },
  clear() {
    store()?.removeItem(ACCESS_KEY);
    store()?.removeItem(REFRESH_KEY);
    store()?.removeItem(ROLE_KEY);
  },
};

const FRIENDLY: Record<string, string> = {
  quote_expired: "That price has expired. We've fetched a new one — please check and confirm again.",
  tampered_quote: "Something changed with that price. Please get a new quote.",
  deposit_required: "Top up your wallet to the minimum deposit to start getting jobs.",
  balance_below_minimum: "Your wallet is below the minimum deposit. Top up to keep getting jobs. Fees from cash trips are taken from this wallet.",
  cash_fee_not_covered: "Your wallet doesn't cover the commission on this cash job. Top up to take cash jobs like this.",
  invalid_pin: "That PIN is not right. Please try again.",
  pin_locked: "Too many wrong PINs. Please wait a little and try again.",
  security_cooldown: "For your safety, payouts pause for a while after you change your payout account.",
  collector_disposal_pending: "You are en route to disposal — new jobs are currently paused.",
  gps_required: "Turn on location. This photo needs a GPS fix before it can be sent.",
  waste_description_required: "Describe the waste so we can price the pickup.",
  waste_description_invalid: "Keep the waste description under 500 characters.",
  pickup_address_required: "Add the address where we should collect the waste.",
  nothing_collected: "Load at least one pickup before you head to disposal.",
};

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0) return "No internet connection. Check your data or Wi-Fi and try again.";
    if (e.code && FRIENDLY[e.code]) return FRIENDLY[e.code];
    const b = e.body as Record<string, unknown> | undefined;
    if (b && typeof b === "object") {
      if (typeof b.detail === "string") return b.detail;
      if (Array.isArray(b.detail)) return b.detail.join(" ");
      const first = Object.entries(b).find(([k]) => k !== "code");
      if (first) {
        const [k, v] = first;
        const msg = Array.isArray(v) ? v.join(" ") : typeof v === "object" && v ? Object.values(v as object).flat().join(" ") : String(v);
        return k === "non_field_errors" || k === "detail" ? msg : `${k.replace(/_/g, " ")}: ${msg}`;
      }
    }
    if (e.status >= 500) return "Rydnow is having a problem right now. Please try again in a moment.";
    if (e.status === 401) return "Please sign in again, then try the upload.";
    if (e.status === 413) return "That file is too large. Maximum size is 5 MB.";
    if (e.status === 415 || e.code === "file_type_invalid") return "That file type is not supported. Use a JPG, PNG, or PDF.";
    return e.message;
  }
  if (e instanceof Error) return e.message;
  return "Something went wrong.";
}

type Query = Record<string, string | number | boolean | undefined | null>;
function qs(q?: Query) {
  if (!q) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  const r = tokens.refresh;
  if (!r) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(apiUrl("/api/auth/token/refresh/"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh: r }) });
      if (!res.ok) return false;
      const data = await res.json();
      tokens.set(data.access, data.refresh);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

export const onUnauthorized = { handler: () => {} };

type Opts = { query?: Query; body?: unknown; raw?: boolean; form?: FormData; anon?: boolean };

export async function request<R>(method: string, path: string, opts: Opts = {}): Promise<R> {
  if (DEMO_MODE) {
    const { demoRequest } = await import("./demo");
    return demoRequest<R>(method, path, opts.query ?? {}, opts.form ? Object.fromEntries(opts.form.entries()) : opts.body);
  }
  const url = apiUrl(`/api${path}${qs(opts.query)}`);
  const doFetch = () => {
    const headers: Record<string, string> = { Accept: opts.raw ? "*/*" : "application/json" };
    if (!opts.form && opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (tokens.access && !opts.anon) headers.Authorization = `Bearer ${tokens.access}`;
    return fetch(url, { method, headers, body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined) });
  };
  let res: Response;
  try {
    res = await doFetch();
    if (res.status === 401 && !opts.anon && tokens.refresh && (await tryRefresh())) res = await doFetch();
  } catch {
    console.error(`Cannot reach the Rydnow API (${API_BASE || "same-origin /api proxy"}). Is the backend up and this site in its CORS_ALLOWED_ORIGINS?`);
    throw new ApiError(0, "Network error");
  }
  if (res.status === 401 && !opts.anon) {
    tokens.clear();
    onUnauthorized.handler();
  }
  if (!res.ok && res.status !== 202) {
    let body: unknown = undefined;
    let json = true;
    try {
      body = await res.json();
    } catch {
      json = false; // an HTML error page from a proxy or Django says nothing useful
    }
    throw new ApiError(res.status, json ? `HTTP ${res.status}` : `Server returned ${res.status} for /api${path}`, body);
  }
  if (opts.raw) return (await res.blob()) as R;
  if (res.status === 204) return undefined as R;
  return (await res.json()) as R;
}

const get = <R>(p: string, q?: Query) => request<R>("GET", p, { query: q });
const post = <R>(p: string, body: unknown = {}) => request<R>("POST", p, { body });
const patch = <R>(p: string, body: unknown) => request<R>("PATCH", p, { body });
const del = (p: string) => request<void>("DELETE", p);
const upload = <R>(p: string, form: FormData, method = "POST", query?: Query) => request<R>(method, p, { form, query });

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function proofForm(b: { photo: File; latitude: number; longitude: number; accuracy_m?: number | null; captured_at: string }) {
  const f = new FormData();
  f.append("photo", b.photo);
  f.append("latitude", String(b.latitude));
  f.append("longitude", String(b.longitude));
  if (b.accuracy_m != null && Number.isFinite(b.accuracy_m)) f.append("accuracy_m", String(Math.round(b.accuracy_m)));
  f.append("captured_at", b.captured_at);
  return f;
}

/** Multipart upload that reports 0–100 while the file is leaving the phone. */
export async function uploadWithProgress<R>(path: string, form: FormData, onProgress?: (pct: number) => void): Promise<R> {
  if (DEMO_MODE) {
    onProgress?.(20);
    await delay(120);
    onProgress?.(70);
    const { demoRequest } = await import("./demo");
    const result = await demoRequest<R>("POST", path, {}, Object.fromEntries(form.entries()));
    onProgress?.(100);
    return result;
  }
  const send = () =>
    new Promise<XMLHttpRequest>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", apiUrl(`/api${path}`));
      xhr.setRequestHeader("Accept", "application/json");
      if (tokens.access) xhr.setRequestHeader("Authorization", `Bearer ${tokens.access}`);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      };
      xhr.onload = () => resolve(xhr);
      xhr.onerror = () => reject(new ApiError(0, "Network error"));
      xhr.send(form);
    });
  let xhr: XMLHttpRequest;
  try {
    xhr = await send();
    if (xhr.status === 401 && tokens.refresh && (await tryRefresh())) xhr = await send();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, "Network error");
  }
  if (xhr.status === 401) {
    tokens.clear();
    onUnauthorized.handler();
  }
  if (xhr.status < 200 || xhr.status >= 300) {
    let body: unknown;
    try {
      body = JSON.parse(xhr.responseText);
    } catch {
      body = undefined;
    }
    throw new ApiError(xhr.status, `HTTP ${xhr.status}`, body);
  }
  onProgress?.(100);
  if (!xhr.responseText) return undefined as R;
  return JSON.parse(xhr.responseText) as R;
}

/** Which profile a dual-role account is editing. Rider mode asks for the rider row; everything else asks for the customer row. */
function profileAs(): "customer" | "rider" {
  return tokens.role === "rider" ? "rider" : "customer";
}

export const api = {
  config: () => request<T.AppConfig>("GET", "/app/config/", { anon: true }),
  auth: {
    requestOtp: (phone: string, purpose: "login" | "register") => request<{ detail: string }>("POST", "/auth/otp/request/", { body: { phone, purpose }, anon: true }),
    login: (phone: string, code: string, role?: "customer" | "rider") => request<T.AuthResponse>("POST", "/auth/login/", { body: role ? { phone, code, role } : { phone, code }, anon: true }),
    register: (b: { phone: string; code: string; full_name: string; role: "customer" | "rider" | "both"; email?: string; promo_code?: string }) => request<T.AuthResponse>("POST", "/auth/register/", { body: b, anon: true }),
    checkSignupCode: (code: string, role: "customer" | "rider" | "both") => request<{ valid: boolean; code: string; kind: string; detail: string }>("POST", "/auth/signup-code/check/", { body: { code, role }, anon: true }),
    becomeRider: () => request<T.AuthResponse>("POST", "/auth/become-rider/"),
    becomeCustomer: () => request<T.AuthResponse>("POST", "/auth/become-customer/"),
    me: () => get<T.Me>("/auth/me/"),
    deleteAccount: () => request<{ deleted: boolean; detail: string }>("POST", "/auth/delete-account/", { body: { confirm: true } }),
  },
  profile: {
    get: () => get<T.CustomerProfile | T.RiderProfile>("/profile/", { as: profileAs() }),
    update: (b: Record<string, unknown>) => request<T.CustomerProfile | T.RiderProfile>("PATCH", "/profile/", { body: b, query: { as: profileAs() } }),
    photo: (file: File) => {
      const f = new FormData();
      f.append("profile_photo", file);
      return upload<T.RiderProfile>("/profile/", f, "PATCH", { as: profileAs() });
    },
  },
  places: {
    search: (q: string) => get<{ results: T.PlaceResult[] }>("/places/search/", { q }),
    list: () => get<T.Landmark[]>("/landmarks/"),
    create: (b: Partial<T.Landmark>) => post<T.Landmark>("/landmarks/", b),
    remove: (id: number) => del(`/landmarks/${id}/`),
  },
  geo: {
    autocomplete: async (q: string, pos?: { lat: number; lng: number } | null, session?: string) => {
      try {
        const query: Record<string, string | number> = { q };
        if (pos) {
          query.lat = pos.lat;
          query.lng = pos.lng;
        }
        if (session) query.session = session;
        return await get<T.GeoAutocompleteResponse>("/geo/autocomplete/", query);
      } catch {
        return { available: false, results: [] } satisfies T.GeoAutocompleteResponse;
      }
    },
    place: async (id: string, session?: string) => {
      try {
        return await get<T.GeoPlaceResponse>(`/geo/place/${encodeURIComponent(id)}/`, session ? { session } : undefined);
      } catch {
        return { available: false, place: null } satisfies T.GeoPlaceResponse;
      }
    },
    reverse: async (lat: number, lng: number) => {
      try {
        return await get<T.GeoReverseResponse>("/geo/reverse/", { lat, lng });
      } catch {
        return { available: false, name: "", address: "", area: "" } satisfies T.GeoReverseResponse;
      }
    },
  },
  /** Server-priced quote. The app displays this payload and never calculates a fare. */
  pricing: {
    quote: (b: T.PriceQuoteRequest) => post<T.PriceQuote>("/pricing/quote/", b),
    /** Public list of active waste bin sizes. No login needed. */
    wasteBins: () => request<unknown>("GET", "/pricing/waste-bins/", { anon: true }),
  },
  bookings: {
    list: () => get<T.Booking[]>("/bookings/"),
    create: (b: Record<string, unknown>) => post<T.Booking>("/bookings/", b),
    get: (id: string) => get<T.Booking>(`/bookings/${id}/`),
    cancel: (id: string, reason: string) => post<T.Booking>(`/bookings/${id}/cancel/`, { reason }),
    tracking: (id: string) => get<T.Tracking>(`/bookings/${id}/tracking/`),
    rate: (id: string, rating: number, comment: string, tip?: string) => post<T.Booking>(`/bookings/${id}/rate/`, { rating, comment, ...(tip ? { tip } : {}) }),
    pay: (id: string, b: { method: "momo" | "card"; network?: string; phone?: string; saved_card_id?: number; callback_url?: string }) => post<T.PaymentIntent>(`/bookings/${id}/pay/`, b),
    share: (id: string) => post<T.ShareLink>(`/bookings/${id}/share/`),
    revokeShare: (id: string) => post<{ detail: string }>(`/bookings/${id}/share/revoke/`),
    sos: (id: string, b: { lat?: number; lng?: number; message?: string }) => post<T.SOS>(`/bookings/${id}/sos/`, b),
    chat: (id: string) => get<T.ChatMsg[]>(`/bookings/${id}/chat/`),
    send: (id: string, body: string) => post<T.ChatMsg>(`/bookings/${id}/chat/`, { body }),
    call: (id: string) => post<{ id: number; status: string; provider: string; customer_proxy: string; rider_proxy: string }>(`/bookings/${id}/call/`),
    // rider steps
    enRoute: (id: string) => post<T.Booking>(`/bookings/${id}/en-route/`),
    arrive: (id: string) => post<T.Booking>(`/bookings/${id}/arrive/`),
    start: (id: string, pin: string) => post<T.Booking>(`/bookings/${id}/start/`, { pin }),
    confirmDelivery: (id: string, pin: string) => post<T.Booking>(`/bookings/${id}/confirm-delivery/`, { pin }),
    stopArrive: (id: string, order: number) => post<T.Booking>(`/bookings/${id}/stops/${order}/arrive/`),
    stopComplete: (id: string, order: number, pin?: string) => post<T.Booking>(`/bookings/${id}/stops/${order}/complete/`, pin ? { pin } : {}),
    stopSkip: (id: string, order: number, reason: string) => post<T.Booking>(`/bookings/${id}/stops/${order}/skip/`, { reason }),
    // mid-trip stops: the customer previews the new fare, asks, and the rider accepts or declines
    stopPreview: (id: string, stops: T.StopInput[]) => post<{ stops: unknown[]; quote: T.StopChangeQuote }>(`/bookings/${id}/stops/requests/preview/`, { stops }),
    stopRequest: (id: string, stops: T.StopInput[]) => post<T.StopRequest>(`/bookings/${id}/stops/requests/`, { stops }),
    stopRequestCancel: (id: string, rid: number) => post<T.StopRequest>(`/bookings/${id}/stops/requests/${rid}/cancel/`, {}),
    stopRequestDecide: (id: string, rid: number, action: "accept" | "decline", reason?: string) =>
      post<{ request: T.StopRequest; booking: T.Booking }>(`/bookings/${id}/stops/requests/${rid}/${action}/`, reason ? { reason } : {}),
    complete: (id: string, b: Record<string, unknown> = {}) => post<T.Receipt>(`/bookings/${id}/complete/`, b),
  },
  publicTrack: (token: string) => request<T.PublicTrack>("GET", `/track/${encodeURIComponent(token)}/`, { anon: true }),
  payments: {
    status: (ref: string) => post<T.PaymentIntent>(`/payments/charges/${encodeURIComponent(ref)}/status/`),
    verify: (ref: string) => post<T.PaymentIntent>(`/payments/charges/${encodeURIComponent(ref)}/verify/`),
    submit: (ref: string, b: { otp?: string; pin?: string }) => post<T.PaymentIntent>(`/payments/charges/${encodeURIComponent(ref)}/submit/`, b),
  },
  /** Online, available riders near the customer (approximate positions, no rider identity). */
  nearbyRiders: (lat: number, lng: number) =>
    get<{ count: number; radius_km: number; riders: { key: string; lat: number; lng: number; heading: number | null; vehicle_type: string; distance_km: number }[] }>("/customer/nearby-riders/", { lat: lat.toFixed(5), lng: lng.toFixed(5) }),
  wallet: {
    get: () => get<T.CustomerWallet>("/customer/wallet/"),
    tx: () => get<{ results: T.WalletTx[] }>("/customer/wallet/transactions/"),
    deposit: (b: { amount: string; method: "momo" | "card"; network?: string; phone?: string; saved_card_id?: number; callback_url?: string }) => post<T.PaymentIntent>("/customer/wallet/deposits/", b),
  },
  cards: {
    list: () => get<T.SavedCard[]>("/customer/cards/"),
    add: (callback_url: string) => post<T.PaymentIntent>("/customer/cards/", { callback_url }),
    setDefault: (id: number) => post<T.SavedCard>(`/customer/cards/${id}/default/`),
    remove: (id: number) => del(`/customer/cards/${id}/`),
  },
  emergency: {
    list: () => get<T.EmergencyContact[]>("/emergency-contacts/"),
    create: (b: Partial<T.EmergencyContact>) => post<T.EmergencyContact>("/emergency-contacts/", b),
    remove: (id: number) => del(`/emergency-contacts/${id}/`),
  },
  recurring: {
    list: () => get<T.Recurring[]>("/recurring-bookings/"),
    create: (b: Record<string, unknown>) => post<T.Recurring>("/recurring-bookings/", b),
    action: (id: number, action: "pause" | "resume" | "skip" | "activate", body: Record<string, unknown> = {}) => post<T.Recurring>(`/recurring-bookings/${id}/${action}/`, body),
  },
  promos: {
    list: () => get<T.PromoList>("/promos/"),
    save: (code: string) => post<{ saved_code: string; saved: T.Promo }>("/promos/saved/", { code }),
    clear: () => del("/promos/saved/"),
  },
  referrals: {
    mine: () => get<T.ReferralsMine>("/referrals/me/"),
    apply: (code: string) => post<T.Referral>("/referrals/apply/", { code }),
  },
  business: {
    list: () => get<T.Business[]>("/business/"),
    create: (b: Record<string, unknown>) => post<T.Business>("/business/", b),
    invoices: (id: number) => get<T.Invoice[]>(`/business/${id}/invoices/`),
    payInvoice: (id: number, b: { method: "momo" | "card" | "bank"; amount?: string }) => post<Record<string, unknown>>(`/invoices/${id}/pay/`, b),
  },
  waste: {
    sites: () => get<T.WasteSite[]>("/waste/sites/"),
    createSite: (b: Record<string, unknown>) => post<T.WasteSite>("/waste/sites/", b),
    addUnit: (siteId: number, b: Record<string, unknown>) => post<Record<string, unknown>>(`/waste/sites/${siteId}/units/`, b),
  },
  support: {
    list: () => get<T.Ticket[]>("/support/tickets/"),
    get: (id: number) => get<T.Ticket>(`/support/tickets/${id}/`),
    create: (b: { subject: string; category: string; body: string; booking?: string }) => post<T.Ticket>("/support/tickets/", b),
    reply: (id: number, body: string) => post<{ id: number; body: string }>(`/support/tickets/${id}/messages/`, { body }),
  },
  notifications: {
    list: (unread?: boolean) => get<T.NoticeList>("/notifications/", unread ? { unread: "true" } : undefined),
    markRead: (ids: number[] | "all") => post<{ marked: number }>("/notifications/mark-read/", ids === "all" ? { all: true } : { ids }),
    prefs: () => get<T.Prefs>("/notifications/preferences/"),
    setPrefs: (b: Partial<T.Prefs>) => patch<T.Prefs>("/notifications/preferences/", b),
  },
  rider: {
    me: () => get<Record<string, unknown>>("/rider/me/"),
    status: () => get<T.RiderStatus>("/rider/status/"),
    /** Checklist with per-step status. Older servers only embed it on /rider/status/. */
    onboarding: async () => {
      try {
        return await get<T.Onboarding>("/rider/onboarding/");
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) return (await get<T.RiderStatus>("/rider/status/")).onboarding;
        throw e;
      }
    },
    requirements: () => get<T.Requirements>("/rider/requirements/"),
    documents: () => get<T.RiderDoc[]>("/rider/documents/"),
    uploadDocument: (b: { document_type: string; file: File; expiry_date?: string; document_number?: string }, onProgress?: (pct: number) => void) => {
      const f = new FormData();
      f.append("document_type", b.document_type);
      f.append("file", b.file);
      if (b.expiry_date) f.append("expiry_date", b.expiry_date);
      if (b.document_number) f.append("document_number", b.document_number);
      return uploadWithProgress<T.RiderDoc>("/rider/documents/", f, onProgress);
    },
    qualifications: () => get<T.Qualification[]>("/rider/qualifications/"),
    applyService: (service: string) => post<T.Qualification>("/rider/qualifications/", { service }),
    resubmitService: (id: number) => post<T.Qualification>(`/rider/qualifications/${id}/resubmit/`),
    submitReview: () => post<{ verification_status: string; submitted_at?: string }>("/rider/submit-review/"),
    selfie: () => get<T.Selfie>("/rider/selfie-check/"),
    uploadSelfie: (file: File) => {
      const f = new FormData();
      f.append("image", file);
      return upload<{ id: number; status: string }>("/rider/selfie-check/", f);
    },
    goOnline: (lat?: number, lng?: number) => post<{ is_online: boolean; online_since: string | null }>("/rider/go-online/", lat != null && lng != null ? { lat, lng } : {}),
    goOffline: () => post<{ is_online: boolean }>("/rider/go-offline/"),
    wasteTrip: async () => {
      try {
        return await get<T.WasteTrip>("/rider/trips/current/");
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.code === "no_open_trip")) return null;
        throw e;
      }
    },
    /** Photo of waste going onto the tricycle. The job becomes collected. */
    loadingProof: (
      id: string,
      b: { photo: File; latitude: number; longitude: number; accuracy_m?: number | null; captured_at: string },
      onProgress?: (pct: number) => void,
    ) => uploadWithProgress<T.WasteTrip>(`/rider/jobs/${id}/loading-proof/`, proofForm(b), onProgress),
    markTripFull: () => post<T.WasteTrip>("/rider/trips/current/full/"),
    disposalProof: (
      b: { photo: File; latitude: number; longitude: number; accuracy_m?: number | null; captured_at: string },
      onProgress?: (pct: number) => void,
    ) => uploadWithProgress<T.WasteTrip>("/rider/trips/current/disposal-proof/", proofForm(b), onProgress),
    ping: (b: { lat: number; lng: number; booking_id?: string; speed_kmh?: number; heading?: number }) => post<Record<string, unknown>>("/rider/location/", b),
    offers: () => get<T.Offer[]>("/rider/offers/"),
    accept: (id: number) => post<T.Booking>(`/rider/offers/${id}/accept/`),
    decline: (id: number, reason = "") => post<{ detail: string }>(`/rider/offers/${id}/decline/`, { reason }),
    jobs: () => get<T.Booking[]>("/rider/jobs/"),
    earnings: (period: "day" | "week" | "month") => get<T.Earnings>("/rider/earnings/", { period }),
    goals: () => get<T.Goal[]>("/rider/goals/"),
    setGoal: (b: { period: "week" | "month"; target_trips?: number; target_earnings?: string }) => post<T.Goal>("/rider/goals/", b),
    statement: (year: number, month: number) => get<T.Statement>("/rider/statements/", { year, month }),
    statementFile: (year: number, month: number, as: "csv" | "pdf") => request<Blob>("GET", "/rider/statements/", { query: { year, month, as }, raw: true }),
    tier: () => get<T.Tier>("/rider/tier/"),
    ratings: () => get<T.Ratings>("/rider/ratings/"),
    heatmap: (hours = 3, service?: string) => get<T.Heatmap>("/rider/heatmap/", { hours, service }),
    announcements: () => get<T.Announcement[]>("/rider/announcements/"),
    wallet: () => get<T.RiderWalletSummary>("/rider/wallet/summary/"),
    walletTx: () => get<{ results: T.WalletTx[] }>("/rider/wallet/transactions/"),
    withdrawals: () => get<{ results: T.Withdrawal[] }>("/rider/wallet/withdrawals/history/"),
    deposit: (b: { amount: string; network: string; phone: string }) => post<T.PaymentIntent>("/rider/wallet/deposits/", b),
    withdraw: (b: { amount: string; idempotency_key: string }) => post<T.Withdrawal>("/rider/wallet/withdrawals/", b),
    setPayoutAccount: (b: { account_name: string; account_number: string; provider: string }) => post<T.RiderPayoutAccount>("/rider/wallet/payout-account/", { method: "mobile_money", ...b }),
    retryPayoutAccount: () => post<T.RiderPayoutAccount>("/rider/wallet/payout-account/retry/", {}),
  },
  gifts: {
    summary: (fare?: string | number) => get<T.GiftSummary>(`/gift-cards/${fare !== undefined ? `?fare=${encodeURIComponent(String(fare))}` : ""}`),
    redeem: (code: string) => post<{ amount: string; gift_balance: string; campaign: string; expires_at: string | null; min_trip_fare: string | null; already_redeemed_by_you?: boolean }>("/gift-cards/redeem/", { code }),
    purchases: () => get<T.GiftPurchase[]>("/gift-cards/purchases/"),
    buy: (b: { amount: string; method: "momo" | "card"; network?: string; phone?: string; recipient_name?: string; message?: string; callback_url?: string }) => post<T.GiftPurchaseStart>("/gift-cards/purchases/", b),
    purchase: (id: number) => get<T.GiftPurchaseStart>(`/gift-cards/purchases/${id}/`),
    ledger: () => get<T.GiftLedgerRow[]>("/gift-cards/ledger/"),
  },
};
