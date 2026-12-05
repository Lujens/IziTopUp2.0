import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Banknote, CreditCard, Smartphone, Wallet } from "lucide-react";
import { toast } from "sonner";
import { api, unwrapItem } from "@/lib/api";
import type { PaymentMethod, Order, Product } from "@/lib/api";
import { formatHTG } from "@/lib/format";
import { isOutOfStock } from "@/lib/stock";
import { useAuth } from "@/lib/auth";
import { useI18n, useTr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout/$packageId")({
  validateSearch: (search: Record<string, unknown>) => ({
    slug: typeof search["slug"] === "string" ? (search["slug"] as string) : undefined,
    playerId: typeof search["playerId"] === "string" ? (search["playerId"] as string) : undefined,
    coupon: typeof search["coupon"] === "string" ? (search["coupon"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Paiement — IziTopUp" },
      {
        name: "description",
        content:
          "Finalise ta recharge : MonCash, NatCash, carte bancaire ou portefeuille IziTopUp.",
      },
      { property: "og:title", content: "Paiement sécurisé — IziTopUp" },
      { property: "og:description", content: "Choisis ton moyen de paiement et reçois ton code." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

// MonCash and the IziTopUp wallet are live. NatCash and card (Stripe) are not wired up yet, so
// they are shown but disabled; flip `available` when each one goes live.
const methods: Array<{
  id: PaymentMethod;
  label: string;
  desc: string;
  icon: typeof Wallet;
  logo?: string;
  available: boolean;
}> = [
  {
    id: "moncash",
    label: "MonCash",
    desc: "Paiement mobile Digicel|Peman mobil Digicel",
    icon: Smartphone,
    logo: "/moncash-logo.jpg",
    available: true,
  },
  {
    id: "natcash",
    label: "NatCash",
    desc: "Paiement mobile Natcom|Peman mobil Natcom",
    icon: Banknote,
    logo: "/natcash-logo.png",
    available: false,
  },
  {
    id: "card",
    label: "Carte bancaire|Kat bankè",
    desc: "Visa / Mastercard",
    icon: CreditCard,
    available: false,
  },
  {
    id: "wallet",
    label: "Portefeuille IziTopUp|Bous IziTopUp",
    desc: "Utilise ton solde|Sèvi ak balans ou",
    icon: Wallet,
    available: true,
  },
];

function CheckoutPage() {
  const { packageId } = Route.useParams();
  const { slug, playerId, coupon } = Route.useSearch();
  const { t } = useI18n();
  const tr = useTr();
  const navigate = useNavigate();
  const { isAuthenticated, ready } = useAuth();
  const [method, setMethod] = useState<PaymentMethod>("moncash");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && !isAuthenticated) navigate({ to: "/connexion" });
  }, [ready, isAuthenticated, navigate]);

  const { data: product } = useQuery({
    queryKey: ["product", slug],
    queryFn: async () => unwrapItem<Product>(await api.products.detail(slug as string), "product"),
    enabled: Boolean(slug),
  });

  const pkg = product?.packages?.find((p) => String(p.id) === packageId) ?? null;
  const outOfStock = pkg ? isOutOfStock(pkg) : false;

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: () => api.referrals.wallet(),
    enabled: ready && isAuthenticated,
  });
  const walletBalance = Number(wallet?.balance ?? 0);
  // The server makes the final check (a promo code can lower the price); this only avoids
  // offering the wallet when it clearly can't cover the package.
  const walletTooLow = !coupon && pkg !== null && walletBalance < Number(pkg.price_htg ?? 0);
  const isAvailable = (id: PaymentMethod, available: boolean) =>
    available && !(id === "wallet" && walletTooLow);

  const pay = async () => {
    setLoading(true);
    try {
      const order = (await api.orders.create({
        package_id: packageId,
        payment_method: method,
        ...(playerId ? { game_uid: playerId } : {}),
        ...(coupon ? { coupon_code: coupon } : {}),
      })) as Order;
      const orderId = String(order.order_id ?? order.id ?? "");
      if (!orderId) throw new Error(tr("Commande introuvable", "Nou pa jwenn kòmand lan"));

      // Wallet orders are paid and delivered by the server right away.
      if (method === "wallet") {
        navigate({ to: "/checkout/return", search: { orderId, transactionId: undefined } });
        return;
      }

      const payment = await api.payments.initiate({ order_id: orderId });
      if (payment.redirect_url) {
        window.location.href = payment.redirect_url;
        return;
      }
      navigate({ to: "/commande/$id", params: { id: orderId } });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : tr("Paiement impossible", "Peman an pa pase"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{t("checkout.title")}</h1>

      <section className="mt-8 rounded-3xl border border-border p-6 shadow-soft">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
          {t("checkout.summary")}
        </h2>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold">{String(product?.name ?? "Recharge")}</p>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {pkg ? String(pkg.name ?? pkg.label ?? pkg.amount ?? "Package") : "Package"}
            </p>
            {playerId && (
              <p className="mt-2 text-xs font-semibold text-muted-foreground">
                {tr("ID joueur", "ID jwè")} : {playerId}
              </p>
            )}
            {coupon && (
              <p className="text-xs font-semibold text-primary">
                {tr("Code promo", "Kòd pwomo")} : {coupon}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <p className="text-2xl font-extrabold text-primary">{formatHTG(pkg?.price_htg)}</p>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-extrabold">{t("checkout.method")}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {methods.map((m) => {
            const available = isAvailable(m.id, m.available);
            const active = method === m.id && available;
            // Labels are "French|Kreyòl"
            const pick = (text: string) => {
              const [fr, ht] = text.split("|");
              return tr(fr ?? text, ht ?? fr ?? text);
            };
            const label = pick(m.label);
            const desc = !m.available
              ? tr("Bientôt disponible", "Byento disponib")
              : m.id === "wallet"
                ? `${tr("Solde", "Balans")} : ${formatHTG(walletBalance)}${walletTooLow ? tr(" — insuffisant", " — pa ase") : ""}`
                : pick(m.desc);
            return (
              <button
                key={m.id}
                type="button"
                disabled={!available}
                aria-disabled={!available}
                onClick={() => available && setMethod(m.id)}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border p-4 text-left transition-all",
                  !available && "cursor-not-allowed border-dashed bg-muted/40 opacity-60 grayscale",
                  available &&
                    (active
                      ? "border-primary bg-primary-soft"
                      : "border-border bg-card hover:border-primary/40"),
                )}
              >
                {m.logo ? (
                  <img
                    src={m.logo}
                    alt={label}
                    width={40}
                    height={40}
                    className="h-10 w-10 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                      active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                    )}
                  >
                    <m.icon className="h-5 w-5" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <Button
        size="lg"
        disabled={loading || outOfStock}
        onClick={pay}
        className="mt-8 h-14 w-full rounded-2xl text-base font-bold shadow-accent"
      >
        {outOfStock
          ? tr("Pas disponible pour le moment", "Pa disponib kounye a")
          : loading
            ? tr("Traitement…", "N ap trete…")
            : t("checkout.pay")}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        {tr(
          "Paiement traité de manière sécurisée. Ton code est livré dès la confirmation.",
          "Peman an fèt an sekirite. Ou resevwa kòd ou depi peman an konfime.",
        )}
      </p>
    </div>
  );
}
