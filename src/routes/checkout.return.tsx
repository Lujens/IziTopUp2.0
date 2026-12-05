import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, Loader2, XCircle } from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { api, unwrapItem } from "@/lib/api";
import type { Order } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { RedeemGuideCard } from "@/components/redeem-guide";
import { useTr } from "@/lib/i18n";

export const Route = createFileRoute("/checkout/return")({
  validateSearch: (search: Record<string, unknown>) => ({
    orderId: typeof search["orderId"] === "string" ? (search["orderId"] as string) : undefined,
    transactionId:
      typeof search["transactionId"] === "string" ? (search["transactionId"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Vérification du paiement — IziTopUp" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutReturnPage,
});

const MAX_ATTEMPTS = 10;
const POLL_INTERVAL_MS = 3000;

type VerifyState = "loading" | "success" | "failed" | "timeout" | "missing";

function CheckoutReturnPage() {
  const { orderId, transactionId } = Route.useSearch();
  const navigate = useNavigate();
  const { isAuthenticated, ready } = useAuth();
  const tr = useTr();
  const [state, setState] = useState<VerifyState>(orderId || transactionId ? "loading" : "missing");
  const [order, setOrder] = useState<Order | null>(null);
  const confettiFired = useRef(false);

  useEffect(() => {
    if (ready && !isAuthenticated) navigate({ to: "/connexion" });
  }, [ready, isAuthenticated, navigate]);

  useEffect(() => {
    if ((!orderId && !transactionId) || !ready || !isAuthenticated) return;
    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      attempts += 1;
      try {
        const result = await api.payments.verify(orderId, transactionId);
        if (cancelled) return;

        if (result.payment_status === "failed") {
          setState("failed");
          return;
        }

        if (result.payment_status === "paid" && result.delivery_status === "delivered") {
          const detail = unwrapItem<Order>(
            await api.orders.detail(result.order_id ?? (orderId as string)),
            "order",
          );
          if (cancelled) return;
          setOrder(detail);
          setState("success");
          return;
        }
      } catch {
        // Treat a failed check as a missed attempt — keep polling until the cap.
      }

      if (cancelled) return;
      if (attempts >= MAX_ATTEMPTS) {
        setState("timeout");
        return;
      }
      timer = setTimeout(check, POLL_INTERVAL_MS);
    };

    check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [orderId, transactionId, ready, isAuthenticated]);

  useEffect(() => {
    if (state === "success" && !confettiFired.current) {
      confettiFired.current = true;
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
    }
  }, [state]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="rounded-[2rem] border border-border p-6 shadow-soft sm:p-10">
        {state === "loading" && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-base font-semibold text-muted-foreground">
              {tr("Vérification de ton paiement…", "N ap verifye peman ou...")}
            </p>
          </div>
        )}

        {state === "missing" && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <XCircle className="h-10 w-10 text-destructive" />
            <p className="text-base font-semibold text-muted-foreground">
              {tr(
                "Nous ne trouvons pas les informations de la commande.",
                "Nou pa jwenn enfòmasyon kòmand lan.",
              )}
            </p>
            <Button asChild className="mt-2 rounded-2xl font-bold shadow-accent">
              <Link to="/">{tr("Retour à l'accueil", "Retounen lakay")}</Link>
            </Button>
          </div>
        )}

        {state === "failed" && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <XCircle className="h-10 w-10 text-destructive" />
            <p className="text-base font-semibold">
              {tr("Paiement échoué — contacte notre support", "Peman echwe — kontakte sipò nou")}
            </p>
            <Button asChild className="mt-2 rounded-2xl font-bold shadow-accent">
              <Link to="/">{tr("Retour à l'accueil", "Retounen lakay")}</Link>
            </Button>
          </div>
        )}

        {state === "timeout" && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <Loader2 className="h-10 w-10 text-primary" />
            <p className="text-base font-semibold">
              {tr(
                "Paiement en cours de traitement — vérifie ton compte dans quelques minutes",
                "Peman an ap trete — tcheke kont ou nan kèk minit",
              )}
            </p>
            <Button asChild variant="outline" className="mt-2 rounded-2xl font-bold">
              <Link to="/compte">{tr("Aller à mon compte", "Ale nan kont mwen")}</Link>
            </Button>
          </div>
        )}

        {state === "success" && (
          <>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-8 w-8 text-success" />
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-extrabold sm:text-3xl">
                  {tr("Paiement confirmé", "Peman konfime")}
                </h1>
                <p className="truncate text-sm text-muted-foreground">
                  {tr("Commande", "Kòmand")} {order?.order_number ?? `#${orderId ?? ""}`}
                </p>
              </div>
            </div>

            <dl className="mt-8 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">{tr("Produit", "Pwodwi")}</dt>
                <dd className="truncate font-semibold">{order?.product_name ?? "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">{tr("Package", "Pake")}</dt>
                <dd className="truncate font-semibold">
                  {order?.package_name ?? order?.package_label ?? "—"}
                </dd>
              </div>
            </dl>

            {order?.delivered_code && (
              <div className="mt-8 rounded-2xl bg-primary-soft p-5">
                <p className="text-xs font-bold uppercase tracking-wide text-accent-foreground">
                  {tr("Ton code", "Kòd ou")}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <code className="min-w-0 flex-1 break-all text-lg font-extrabold">
                    {order.delivered_code}
                  </code>
                  <Button
                    size="sm"
                    className="shrink-0 rounded-xl font-bold"
                    onClick={() => {
                      navigator.clipboard.writeText(String(order.delivered_code));
                      toast.success(tr("Code copié !", "Kòd la kopye!"));
                    }}
                  >
                    <Copy className="mr-1.5 h-4 w-4" /> {tr("Copier", "Kopye")}
                  </Button>
                </div>
              </div>
            )}

            {order?.delivered_code && (
              <RedeemGuideCard
                productName={order.product_name}
                productSlug={order["product_slug"]}
              />
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="outline" className="rounded-2xl font-bold">
                <Link to="/compte">{tr("Mes commandes", "Kòmand mwen yo")}</Link>
              </Button>
              <Button asChild className="rounded-2xl font-bold shadow-accent">
                <Link to="/boutique" search={{ q: undefined }}>
                  {tr("Recharger encore", "Rechaje ankò")}
                </Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
