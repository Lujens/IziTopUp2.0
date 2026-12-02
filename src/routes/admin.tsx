import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Package as PackageIcon,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { AdminLog, AdminOrder, AdminPackageStock } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatHTG, formatUSD, toNumber } from "@/lib/format";
import { NOINDEX } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — IziTopUp" }, NOINDEX] }),
  component: AdminPage,
});

function formatDateTime(value: unknown): string {
  if (!value || typeof value !== "string") return "—";
  const d = new Date(value.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STATUS_STYLE: Record<string, string> = {
  paid: "bg-success/15 text-success",
  delivered: "bg-success/15 text-success",
  pending: "bg-amber-500/15 text-amber-700",
  failed: "bg-destructive/15 text-destructive",
  refunded: "bg-muted text-muted-foreground",
};

const STATUS_LABEL: Record<string, string> = {
  paid: "Payée",
  pending: "En attente",
  failed: "Échouée",
  refunded: "Remboursée",
  delivered: "Livrée",
};

function StatusPill({ value }: { value: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold",
        STATUS_STYLE[value] ?? "bg-muted text-muted-foreground",
      )}
    >
      {STATUS_LABEL[value] ?? value}
    </span>
  );
}

function AdminPage() {
  const { user, ready, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const role = String(user?.["role"] ?? "");
  const allowed = role === "admin" || role === "staff";

  useEffect(() => {
    if (ready && !isAuthenticated) navigate({ to: "/connexion" });
  }, [ready, isAuthenticated, navigate]);

  if (!ready || !isAuthenticated) return null;

  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold">Accès réservé</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cette page est réservée à l&apos;équipe IziTopUp.
        </p>
        <Button asChild className="mt-6 rounded-2xl font-bold">
          <Link to="/">Retour à l&apos;accueil</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connecté en tant que {String(user?.first_name ?? "")} ·{" "}
            {role === "admin" ? "administrateur" : "équipe"}
          </p>
        </div>
      </div>

      <Tabs defaultValue="dashboard" className="mt-8">
        <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-2xl bg-secondary/70 p-1">
          <TabsTrigger value="dashboard" className="rounded-xl font-semibold">
            Tableau de bord
          </TabsTrigger>
          <TabsTrigger value="stock" className="rounded-xl font-semibold">
            Stock & recharge
          </TabsTrigger>
          <TabsTrigger value="orders" className="rounded-xl font-semibold">
            Commandes
          </TabsTrigger>
          <TabsTrigger value="activity" className="rounded-xl font-semibold">
            Activité
          </TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="mt-6">
          <Dashboard />
        </TabsContent>
        <TabsContent value="stock" className="mt-6">
          <Stock isAdmin={role === "admin"} />
        </TabsContent>
        <TabsContent value="orders" className="mt-6">
          <Orders />
        </TabsContent>
        <TabsContent value="activity" className="mt-6">
          <Activity />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- Dashboard ---------------- */

function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warn" | "primary";
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-border p-5",
        tone === "warn" && "border-amber-500/40 bg-amber-500/10",
        tone === "primary" && "border-primary/30 bg-primary-soft",
      )}
    >
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-extrabold sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Dashboard() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => api.admin.stats(),
    refetchInterval: 60_000,
  });

  if (isLoading) return <div className="h-40 animate-pulse rounded-3xl bg-muted" />;
  if (isError || !data)
    return <p className="text-sm text-destructive">Impossible de charger les chiffres.</p>;

  return (
    <div className="space-y-6">
      {(data.undelivered > 0 || data.low_stock > 0) && (
        <div className="flex gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            {data.undelivered > 0 && (
              <p className="font-semibold">
                {data.undelivered} commande(s) payée(s) sans code livré — à traiter manuellement.
              </p>
            )}
            {data.low_stock > 0 && (
              <p className="font-semibold">
                {data.low_stock} package(s) avec 2 codes ou moins — pense à recharger.
              </p>
            )}
          </div>
        </div>
      )}

      {data.is_admin && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            tone="primary"
            label="Ventes aujourd'hui"
            value={formatHTG(data.revenue_today_htg)}
          />
          <StatCard
            tone="primary"
            label="Ventes ce mois"
            value={formatHTG(data.revenue_month_htg)}
          />
          <StatCard
            tone="primary"
            label="Ventes au total"
            value={formatHTG(data.revenue_total_htg)}
            hint="Hors achats payés avec le portefeuille"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Commandes aujourd'hui" value={String(data.orders_today)} />
        <StatCard label="Payées aujourd'hui" value={String(data.paid_today)} />
        <StatCard label="Payées (7 jours)" value={String(data.paid_7d)} />
        <StatCard label="En attente (48 h)" value={String(data.pending)} />
        <StatCard
          label="Échouées (7 jours)"
          value={String(data.failed_7d)}
          tone={data.failed_7d > 0 ? "warn" : "default"}
        />
        <StatCard
          label="Payées non livrées"
          value={String(data.undelivered)}
          tone={data.undelivered > 0 ? "warn" : "default"}
        />
        <StatCard label="Inscriptions (7 jours)" value={String(data.signups_7d)} />
        <StatCard label="Comptes au total" value={String(data.users_total)} />
      </div>

      <Button
        variant="outline"
        className="rounded-2xl font-bold"
        onClick={() => refetch()}
        disabled={isFetching}
      >
        <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} /> Actualiser
      </Button>
    </div>
  );
}

/* ---------------- Stock & refill ---------------- */

function stockTone(available: number) {
  if (available <= 0) return "bg-destructive/15 text-destructive";
  if (available <= 2) return "bg-amber-500/15 text-amber-700";
  return "bg-success/15 text-success";
}

function Stock({ isAdmin }: { isAdmin: boolean }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "inventory"],
    queryFn: () => api.admin.inventory(),
  });
  const [open, setOpen] = useState<string | null>(null);

  const byProduct = useMemo(() => {
    const groups = new Map<string, AdminPackageStock[]>();
    for (const pkg of data?.packages ?? []) {
      const list = groups.get(pkg.product_name) ?? [];
      list.push(pkg);
      groups.set(pkg.product_name, list);
    }
    return [...groups.entries()];
  }, [data]);

  if (isLoading) return <div className="h-40 animate-pulse rounded-3xl bg-muted" />;
  if (isError) return <p className="text-sm text-destructive">Impossible de charger le stock.</p>;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Touche un package pour ajouter des codes. Colle un code par ligne : les lignes vides et les
        doublons sont ignorés automatiquement.
      </p>
      {byProduct.map(([product, packages]) => {
        const total = packages.reduce((sum, p) => sum + toNumber(p.available), 0);
        return (
          <section key={product} className="rounded-3xl border border-border p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">{product}</h2>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", stockTone(total))}>
                {total} en stock
              </span>
            </div>
            <div className="mt-4 space-y-2">
              {packages.map((pkg) => {
                const id = String(pkg.package_id);
                const available = toNumber(pkg.available);
                const isOpen = open === id;
                return (
                  <div key={id} className="rounded-2xl bg-secondary/60">
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : id)}
                      className="flex w-full items-center gap-3 p-3 text-left sm:p-4"
                    >
                      <PackageIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">
                          {pkg.label}
                          {toNumber(pkg.is_active) === 0 && (
                            <span className="ml-2 text-xs font-semibold text-muted-foreground">
                              (désactivé)
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {formatHTG(pkg.price_htg)} · {toNumber(pkg.sold)} vendu(s)
                          {pkg.last_added ? ` · ajout le ${formatDateTime(pkg.last_added)}` : ""}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
                          stockTone(available),
                        )}
                      >
                        {available}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                    {isOpen && <RefillPanel pkg={pkg} isAdmin={isAdmin} />}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function RefillPanel({ pkg, isAdmin }: { pkg: AdminPackageStock; isAdmin: boolean }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const lines = useMemo(
    () => [
      ...new Set(
        text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean),
      ),
    ],
    [text],
  );

  const codesQuery = useQuery({
    queryKey: ["admin", "codes", String(pkg.package_id)],
    queryFn: () => api.admin.codes(pkg.package_id),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const add = useMutation({
    mutationFn: () => api.admin.addCodes({ package_id: pkg.package_id, codes: text }),
    onSuccess: (res) => {
      const dup = res.duplicates > 0 ? ` · ${res.duplicates} doublon(s) ignoré(s)` : "";
      toast.success(`${res.added} code(s) ajouté(s)${dup}`);
      setText("");
      refresh();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Échec de l'ajout"),
  });

  const invalidate = useMutation({
    mutationFn: (codeId: string | number) => api.admin.invalidateCode(codeId),
    onSuccess: () => {
      toast.success("Code retiré du stock");
      refresh();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Échec"),
  });

  return (
    <div className="space-y-4 border-t border-border p-3 sm:p-4">
      {isAdmin && <PriceEditor pkg={pkg} onSaved={refresh} />}
      <div className="space-y-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"Colle les codes ici, un par ligne\nABCD-1234-EFGH\nIJKL-5678-MNOP"}
          className="rounded-xl font-mono text-sm"
          aria-label={`Codes à ajouter pour ${pkg.product_name} ${pkg.label}`}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {lines.length} code(s) prêt(s) pour {pkg.product_name} · {pkg.label}
          </p>
          <Button
            className="rounded-xl font-bold"
            disabled={lines.length === 0 || add.isPending}
            onClick={() => add.mutate()}
          >
            {add.isPending ? "Ajout…" : `Ajouter ${lines.length || ""} code(s)`}
          </Button>
        </div>
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Derniers codes
        </p>
        {codesQuery.isLoading && <p className="mt-2 text-xs text-muted-foreground">Chargement…</p>}
        <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
          {(codesQuery.data?.codes ?? []).map((c) => (
            <li
              key={String(c.id)}
              className="flex items-center gap-2 rounded-xl bg-background px-3 py-2 text-xs"
            >
              <code className="min-w-0 flex-1 truncate font-mono">{c.code_masked}</code>
              <span className="hidden text-muted-foreground sm:inline">
                {c.status === "sold"
                  ? `vendu · ${c.order_number ?? ""}`
                  : formatDateTime(c.added_at)}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-bold",
                  c.status === "available"
                    ? "bg-success/15 text-success"
                    : c.status === "sold"
                      ? "bg-muted text-muted-foreground"
                      : "bg-destructive/15 text-destructive",
                )}
              >
                {c.status === "available" ? "dispo" : c.status === "sold" ? "vendu" : "retiré"}
              </span>
              {c.status === "available" && (
                <button
                  type="button"
                  className="font-semibold text-destructive hover:underline"
                  onClick={() => {
                    if (window.confirm("Retirer ce code du stock ? Il ne sera jamais livré.")) {
                      invalidate.mutate(c.id);
                    }
                  }}
                >
                  Retirer
                </button>
              )}
            </li>
          ))}
          {codesQuery.data && codesQuery.data.codes.length === 0 && (
            <li className="text-xs text-muted-foreground">Aucun code pour ce package.</li>
          )}
        </ul>
      </div>
    </div>
  );
}

function PriceEditor({ pkg, onSaved }: { pkg: AdminPackageStock; onSaved: () => void }) {
  const [htg, setHtg] = useState(String(toNumber(pkg.price_htg)));
  const [usd, setUsd] = useState(String(toNumber(pkg.price_usd)));
  const [active, setActive] = useState(toNumber(pkg.is_active) === 1);

  const changed =
    toNumber(htg) !== toNumber(pkg.price_htg) ||
    toNumber(usd) !== toNumber(pkg.price_usd) ||
    active !== (toNumber(pkg.is_active) === 1);
  const rate = toNumber(usd) > 0 ? toNumber(htg) / toNumber(usd) : 0;

  const save = useMutation({
    mutationFn: () =>
      api.admin.updatePackage({
        package_id: pkg.package_id,
        price_htg: toNumber(htg),
        price_usd: toNumber(usd),
        is_active: active,
      }),
    onSuccess: () => {
      toast.success(`Prix de ${pkg.product_name} · ${pkg.label} mis à jour`);
      onSaved();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Échec"),
  });

  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Prix</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
        <label className="space-y-1 text-xs font-semibold">
          <span>Prix MonCash (HTG)</span>
          <Input
            inputMode="decimal"
            value={htg}
            onChange={(e) => setHtg(e.target.value)}
            className="h-10 rounded-lg"
          />
        </label>
        <label className="space-y-1 text-xs font-semibold">
          <span>Prix affiché (USD)</span>
          <Input
            inputMode="decimal"
            value={usd}
            onChange={(e) => setUsd(e.target.value)}
            className="h-10 rounded-lg"
          />
        </label>
        <label className="flex h-10 items-center gap-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 accent-[var(--primary)]"
          />
          En vente
        </label>
        <Button
          className="h-10 rounded-lg font-bold"
          disabled={!changed || save.isPending || toNumber(htg) <= 0 || toNumber(usd) <= 0}
          onClick={() => {
            if (!active && toNumber(pkg.is_active) === 1) {
              if (
                !window.confirm(
                  "Retirer ce package de la vente ? Il ne sera plus visible sur le site.",
                )
              )
                return;
            }
            save.mutate();
          }}
        >
          {save.isPending ? "…" : "Enregistrer"}
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        {rate > 0 ? `Taux implicite : 1 USD ≈ ${rate.toFixed(0)} HTG. ` : ""}
        Les commandes déjà passées gardent leur prix.
      </p>
    </div>
  );
}

/* ---------------- Orders ---------------- */

const STATUS_FILTERS = [
  ["all", "Toutes"],
  ["paid", "Payées"],
  ["pending", "En attente"],
  ["failed", "Échouées"],
  ["undelivered", "Payées non livrées"],
  ["refunded", "Remboursées"],
] as const;

const METHOD_FILTERS = [
  ["all", "Tous moyens"],
  ["moncash", "MonCash"],
  ["wallet", "Portefeuille"],
  ["natcash", "NatCash"],
  ["card", "Carte"],
] as const;

function Orders() {
  const [status, setStatus] = useState("all");
  const [method, setMethod] = useState("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["admin", "orders", status, method, q, page],
    queryFn: () => api.admin.orders({ status, method, q, page }),
  });

  const selectClass =
    "h-11 rounded-xl border border-input bg-background px-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="space-y-4">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQ(search.trim());
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="N° de commande, email, ID joueur, transaction MonCash…"
            className="h-11 rounded-xl pl-9"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className={selectClass}
          aria-label="Statut"
        >
          {STATUS_FILTERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={method}
          onChange={(e) => {
            setMethod(e.target.value);
            setPage(1);
          }}
          className={selectClass}
          aria-label="Moyen de paiement"
        >
          {METHOD_FILTERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <Button type="submit" className="h-11 rounded-xl font-bold">
          Chercher
        </Button>
      </form>

      {isLoading && <div className="h-40 animate-pulse rounded-3xl bg-muted" />}
      {isError && <p className="text-sm text-destructive">Impossible de charger les commandes.</p>}

      <div className="space-y-2">
        {(data?.orders ?? []).map((o) => (
          <OrderRow key={String(o.id)} order={o} />
        ))}
        {data && data.orders.length === 0 && (
          <p className="rounded-2xl bg-secondary/60 p-6 text-center text-sm text-muted-foreground">
            Aucune commande pour ces filtres.
          </p>
        )}
      </div>

      {data && (page > 1 || data.has_more) && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            className="rounded-xl font-bold"
            disabled={page === 1 || isFetching}
            onClick={() => setPage((p) => p - 1)}
          >
            Précédent
          </Button>
          <span className="text-xs text-muted-foreground">Page {page}</span>
          <Button
            variant="outline"
            className="rounded-xl font-bold"
            disabled={!data.has_more || isFetching}
            onClick={() => setPage((p) => p + 1)}
          >
            Suivant
          </Button>
        </div>
      )}
    </div>
  );
}

function OrderRow({ order: o }: { order: AdminOrder }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-3 text-left sm:p-4"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">
            {o.product_name} · {o.package_label}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {o.order_number} · {formatDateTime(o.created_at)} · {o.email}
          </span>
        </span>
        <span className="text-sm font-extrabold">{formatHTG(o.price_htg)}</span>
        <span className="flex gap-1">
          <StatusPill value={o.payment_status} />
          {o.payment_status === "paid" && <StatusPill value={o.delivery_status} />}
        </span>
      </button>
      {open && (
        <dl className="grid gap-2 border-t border-border p-3 text-xs sm:grid-cols-2 sm:p-4">
          <Detail
            label="Client"
            value={`${o.first_name ?? ""} ${o.last_name ?? ""} · ${o.email ?? ""}`}
          />
          <Detail label="ID joueur" value={o.game_uid || "—"} />
          <Detail label="Montant" value={`${formatHTG(o.price_htg)} · ${formatUSD(o.price_usd)}`} />
          <Detail label="Paiement" value={o.payment_method.toUpperCase()} />
          <Detail label="Référence paiement" value={o.provider_ref || "—"} copy />
          <Detail
            label="Code livré"
            value={o.delivered_code || "—"}
            copy={Boolean(o.delivered_code)}
          />
          {o.coupon_code && <Detail label="Code promo" value={o.coupon_code} />}
        </dl>
      )}
    </div>
  );
}

function Detail({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="font-semibold text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-2 font-semibold">
        <span className="min-w-0 break-all">{value}</span>
        {copy && value !== "—" && (
          <button
            type="button"
            aria-label={`Copier ${label}`}
            className="shrink-0 text-primary"
            onClick={() => {
              navigator.clipboard.writeText(value);
              toast.success("Copié");
            }}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        )}
      </dd>
    </div>
  );
}

/* ---------------- Activity ---------------- */

const ACTION_LABEL: Record<string, string> = {
  register: "Nouvelle inscription",
  login: "Connexion",
  order_created: "Commande créée",
  code_auto_delivered: "Code livré",
  code_delivered: "Code livré",
  codes_added: "Codes ajoutés au stock",
  package_updated: "Prix / mise en vente modifiés",
  code_invalidated: "Code retiré du stock",
  delivery_failed_no_stock: "Livraison impossible : stock vide",
  auto_delivery_error: "Erreur de livraison",
  moncash_init_failed: "MonCash a refusé le paiement",
  moncash_auth_failed: "MonCash : identifiants refusés",
  moncash_amount_mismatch: "MonCash : montant incorrect",
  moncash_reference_mismatch: "MonCash : commande incorrecte",
  wallet_order_refunded: "Commande portefeuille remboursée",
  wallet_refund_failed: "Remboursement portefeuille échoué",
  wallet_order_error: "Erreur commande portefeuille",
};

const PROBLEM_ACTIONS = new Set([
  "delivery_failed_no_stock",
  "auto_delivery_error",
  "moncash_init_failed",
  "moncash_auth_failed",
  "moncash_amount_mismatch",
  "moncash_reference_mismatch",
  "wallet_refund_failed",
  "wallet_order_error",
]);

function summarize(log: AdminLog): string {
  if (!log.details) return "";
  try {
    const d = JSON.parse(log.details) as Record<string, unknown>;
    const parts: string[] = [];
    if (d["package"]) parts.push(String(d["package"]));
    if (d["added"] !== undefined) parts.push(`${String(d["added"])} ajouté(s)`);
    if (d["duplicates"]) parts.push(`${String(d["duplicates"])} doublon(s)`);
    if (d["order_number"]) parts.push(String(d["order_number"]));
    else if (d["order_id"]) parts.push(`commande #${String(d["order_id"])}`);
    if (d["method"]) parts.push(String(d["method"]));
    const from = d["from"] as { htg?: number } | undefined;
    const to = d["to"] as { htg?: number; active?: number } | undefined;
    if (from && to) {
      parts.push(
        `${String(from.htg)} → ${String(to.htg)} HTG${to.active === 0 ? " · retiré de la vente" : ""}`,
      );
    }
    if (d["error"]) parts.push(String(d["error"]));
    return parts.join(" · ");
  } catch {
    return "";
  }
}

function Activity() {
  const [filter, setFilter] = useState("");
  const [applied, setApplied] = useState("");
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "logs", applied],
    queryFn: () => api.admin.logs(applied),
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(filter.trim());
        }}
      >
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filtrer (ex. moncash, codes_added, order)…"
          className="h-11 rounded-xl"
        />
        <Button type="submit" className="h-11 rounded-xl font-bold">
          Filtrer
        </Button>
      </form>
      {isLoading && <div className="h-40 animate-pulse rounded-3xl bg-muted" />}
      {isError && (
        <p className="text-sm text-destructive">Impossible de charger l&apos;activité.</p>
      )}
      <ul className="space-y-1.5">
        {(data?.logs ?? []).map((log) => {
          const problem = PROBLEM_ACTIONS.has(log.action);
          return (
            <li
              key={String(log.id)}
              className={cn(
                "flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-xl px-3 py-2 text-xs",
                problem ? "bg-destructive/10" : "bg-secondary/60",
              )}
            >
              <span className="shrink-0 text-muted-foreground">
                {formatDateTime(log.created_at)}
              </span>
              <span className={cn("font-bold", problem && "text-destructive")}>
                {ACTION_LABEL[log.action] ?? log.action}
              </span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {summarize(log)}
              </span>
              {log.email && <span className="truncate text-muted-foreground">{log.email}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
