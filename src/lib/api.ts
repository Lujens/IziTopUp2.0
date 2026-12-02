export const API_BASE = "https://api.izitopups.com/api";

export const TOKEN_KEY = "izitopop_token";
export const USER_KEY = "izitopop_user";

export type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setSession(token: string, user: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user ?? null));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export function getStoredUser<T = AuthUser>(): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  auth?: boolean;
};

/** Add the visitor's FR/HT choice so the API can send emails in that language. */
function withLang(url: string): string {
  let lang = "fr";
  try {
    if (typeof window !== "undefined" && window.localStorage.getItem("izitopop_lang") === "ht")
      lang = "ht";
  } catch {
    // storage blocked: keep French
  }
  return `${url}${url.includes("?") ? "&" : "?"}lang=${lang}`;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = false } = options;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    const init: RequestInit = { method, headers };
    if (body !== undefined) init.body = JSON.stringify(body);
    res = await fetch(withLang(`${API_BASE}${path}`), init);
  } catch {
    throw new ApiError("Connexion impossible. Vérifie ton réseau.", 0);
  }

  if (res.status === 401 && auth) {
    clearSession();
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    json = null;
  }

  if (!res.ok || !json || json.success === false) {
    throw new ApiError(json?.message || `Erreur ${res.status}`, res.status);
  }

  return (json.data ?? ({} as T)) as T;
}

/* ---------------- Types ---------------- */

export type AuthUser = {
  id?: number | string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  referral_code?: string;
  points?: number;
  wallet_balance?: number | string;
  [key: string]: unknown;
};

export type Package = {
  id: number | string;
  name?: string;
  label?: string;
  amount?: string | number;
  price_usd?: string | number;
  price_htg?: string | number;
  bonus?: string | null;
  /** Number of unsold codes, as returned by the products API. */
  stock_count?: number | string;
  [key: string]: unknown;
};

export type Product = {
  id: number | string;
  name?: string;
  slug?: string;
  category?: string;
  description?: string;
  image?: string;
  image_url?: string;
  packages?: Package[];
  /** Unsold codes across all of the game's packages. */
  stock_count?: number | string;
  [key: string]: unknown;
};

export type Order = {
  id?: number | string;
  order_id?: number | string;
  order_number?: string;
  status?: string;
  payment_status?: string;
  delivery_status?: string;
  delivered_code?: string | null;
  payment_method?: string;
  price_usd?: string | number;
  price_htg?: string | number;
  product_name?: string;
  package_name?: string;
  /** What the PHP API actually returns for the package name. */
  package_label?: string;
  created_at?: string;
  [key: string]: unknown;
};

export type WalletTransaction = {
  id?: number | string;
  type?: string;
  amount?: string | number;
  description?: string;
  created_at?: string;
  [key: string]: unknown;
};

export type ReferralStats = {
  referral_code?: string;
  referral_link?: string;
  points?: number;
  wallet_balance?: number | string;
  referrals?: Array<Record<string, unknown>>;
  points_history?: Array<Record<string, unknown>>;
};

export type Wallet = {
  balance?: number | string;
  points?: number;
  transactions?: WalletTransaction[];
};

export type AdminStats = {
  orders_today: number;
  paid_today: number;
  paid_7d: number;
  pending: number;
  failed_7d: number;
  undelivered: number;
  signups_7d: number;
  users_total: number;
  low_stock: number;
  is_admin: boolean;
  revenue_today_htg?: number;
  revenue_month_htg?: number;
  revenue_total_htg?: number;
};

export type AdminOrder = {
  id: number | string;
  order_number: string;
  created_at: string;
  game_uid?: string | null;
  price_usd: string | number;
  price_htg: string | number;
  payment_method: string;
  payment_status: string;
  delivery_status: string;
  coupon_code?: string | null;
  first_name?: string;
  last_name?: string;
  email?: string;
  product_name?: string;
  package_label?: string;
  provider_ref?: string | null;
  delivered_code?: string | null;
};

export type AdminPackageStock = {
  package_id: number | string;
  label: string;
  price_htg: string | number;
  price_usd: string | number;
  is_active: number | string;
  product_id: number | string;
  product_name: string;
  slug: string;
  available: number | string;
  sold: number | string;
  invalid: number | string;
  last_added: string | null;
};

export type AdminCode = {
  id: number | string;
  code_masked: string;
  status: "available" | "sold" | "invalid";
  added_at: string;
  sold_at: string | null;
  order_number: string | null;
};

export type AdminLog = {
  id: number | string;
  action: string;
  details: string | null;
  created_at: string;
  email: string | null;
};

export type PaymentMethod = "moncash" | "natcash" | "card" | "wallet";

/* ---------------- Endpoints ---------------- */

export const api = {
  auth: {
    register: (body: {
      first_name: string;
      last_name: string;
      email: string;
      phone: string;
      password: string;
      referral_code?: string;
    }) =>
      apiRequest<{ token: string; user: AuthUser }>("/auth/index.php?action=register", {
        method: "POST",
        body,
      }),
    login: (body: { email: string; password: string }) =>
      apiRequest<{ token: string; user: AuthUser }>("/auth/index.php?action=login", {
        method: "POST",
        body,
      }),
    logout: () => apiRequest<unknown>("/auth/index.php?action=logout", { auth: true }),
    me: () => apiRequest<AuthUser>("/auth/index.php?action=me", { auth: true }),
    forgotPassword: (body: { email: string }) =>
      apiRequest<unknown>("/auth/index.php?action=forgot-password", { method: "POST", body }),
    resetPassword: (body: { token: string; password: string }) =>
      apiRequest<unknown>("/auth/index.php?action=reset-password", { method: "POST", body }),
  },
  products: {
    list: () => apiRequest<Product[] | { products: Product[] }>("/products/index.php?action=list"),
    detail: (slug: string) =>
      apiRequest<Product | { product: Product }>(
        `/products/index.php?action=detail&slug=${encodeURIComponent(slug)}`,
      ),
  },
  orders: {
    create: (body: {
      package_id: number | string;
      payment_method: PaymentMethod;
      game_uid?: string;
      coupon_code?: string;
    }) =>
      apiRequest<Order>("/orders/index.php?action=create", { method: "POST", body, auth: true }),
    list: () =>
      apiRequest<Order[] | { orders: Order[] }>("/orders/index.php?action=list", { auth: true }),
    detail: (id: string | number) =>
      apiRequest<Order | { order: Order }>(`/orders/index.php?action=detail&id=${id}`, {
        auth: true,
      }),
  },
  payments: {
    initiate: (body: { order_id: string | number }) =>
      apiRequest<{ redirect_url?: string; client_secret?: string }>(
        "/payments/index.php?action=initiate",
        { method: "POST", body, auth: true },
      ),
    // MonCash sends the player back with only ?transactionId=, so accept either identifier.
    verify: (orderId: string | number | undefined, transactionId?: string) =>
      apiRequest<{ order_id?: number; payment_status?: string; delivery_status?: string }>(
        `/payments/index.php?action=verify${orderId ? `&order_id=${orderId}` : ""}${
          transactionId ? `&transaction_id=${encodeURIComponent(transactionId)}` : ""
        }`,
        { auth: true },
      ),
  },
  admin: {
    stats: () => apiRequest<AdminStats>("/admin/index.php?action=stats", { auth: true }),
    orders: (f: { status?: string; method?: string; q?: string; page?: number }) =>
      apiRequest<{ orders: AdminOrder[]; page: number; has_more: boolean }>(
        `/admin/index.php?action=orders&status=${f.status ?? "all"}&method=${f.method ?? "all"}&page=${
          f.page ?? 1
        }&q=${encodeURIComponent(f.q ?? "")}`,
        { auth: true },
      ),
    inventory: () =>
      apiRequest<{ packages: AdminPackageStock[] }>("/admin/index.php?action=inventory", {
        auth: true,
      }),
    codes: (packageId: number | string) =>
      apiRequest<{ codes: AdminCode[] }>(`/admin/index.php?action=codes&package_id=${packageId}`, {
        auth: true,
      }),
    addCodes: (body: { package_id: number | string; codes: string }) =>
      apiRequest<{ added: number; duplicates: number; duplicate_hints: string[] }>(
        "/admin/index.php?action=add-codes",
        { method: "POST", body, auth: true },
      ),
    invalidateCode: (codeId: number | string) =>
      apiRequest<unknown>("/admin/index.php?action=invalidate-code", {
        method: "POST",
        body: { code_id: codeId },
        auth: true,
      }),
    updatePackage: (body: {
      package_id: number | string;
      price_htg: number;
      price_usd: number;
      is_active: boolean;
    }) =>
      apiRequest<unknown>("/admin/index.php?action=update-package", {
        method: "POST",
        body,
        auth: true,
      }),
    logs: (filter: string) =>
      apiRequest<{ logs: AdminLog[] }>(
        `/admin/index.php?action=logs&filter=${encodeURIComponent(filter)}`,
        { auth: true },
      ),
  },
  referrals: {
    profile: () => apiRequest<AuthUser>("/referrals/index.php?action=profile", { auth: true }),
    stats: () => apiRequest<ReferralStats>("/referrals/index.php?action=stats", { auth: true }),
    wallet: () => apiRequest<Wallet>("/referrals/index.php?action=wallet", { auth: true }),
    updateProfile: (body: { first_name: string; last_name: string; phone: string }) =>
      apiRequest<AuthUser>("/referrals/index.php?action=update-profile", {
        method: "POST",
        body,
        auth: true,
      }),
    redeemPoints: (body: { points: number }) =>
      apiRequest<unknown>("/referrals/index.php?action=redeem-points", {
        method: "POST",
        body,
        auth: true,
      }),
    validateCoupon: (code: string, productId: number | string) =>
      apiRequest<{ discount?: number | string; valid?: boolean; [k: string]: unknown }>(
        `/referrals/index.php?action=validate-coupon&code=${encodeURIComponent(String(code))}&product_id=${productId}`,
        { auth: true },
      ),
  },
};

/* ---------------- Helpers ---------------- */

export function unwrapList<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj[key])) return obj[key] as T[];
    for (const value of Object.values(obj)) {
      if (Array.isArray(value)) return value as T[];
    }
  }
  return [];
}

export function unwrapItem<T>(data: unknown, key: string): T | null {
  if (!data || typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  if (obj[key] && typeof obj[key] === "object") return obj[key] as T;
  return obj as T;
}
