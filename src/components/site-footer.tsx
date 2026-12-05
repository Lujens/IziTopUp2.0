import { Link } from "@tanstack/react-router";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/contact";
import { useI18n, useTr } from "@/lib/i18n";

export function SiteFooter() {
  const { t } = useI18n();
  const tr = useTr();
  return (
    <footer className="mt-20 border-t border-border bg-secondary/60">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="min-w-0">
            <img src="/IziTopUp-logo.png" alt="IziTopUp" className="h-14 w-auto" />
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              {tr(
                "La façon la plus simple de recharger tes jeux en Haïti. Paiement MonCash, code livré instantanément.",
                "Fason ki pi fasil pou rechaje jwèt ou ann Ayiti. Peye ak MonCash, kòd la rive lamenm.",
              )}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold">{tr("Navigation", "Navigasyon")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link to="/boutique" className="hover:text-foreground">
                  {t("nav.shop")}
                </Link>
              </li>
              <li>
                <Link to="/compte" className="hover:text-foreground">
                  {t("nav.account")}
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-foreground">
                  {t("nav.faq")}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-foreground">
                  {t("nav.contact")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold">{tr("Paiement", "Peman")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>MonCash</li>
              <li>NatCash · {tr("bientôt", "byento")}</li>
              <li>
                {tr("Carte bancaire", "Kat bankè")} · {tr("bientôt", "byento")}
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold">Support</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <a
                  href={SUPPORT_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground"
                >
                  WhatsApp {SUPPORT_WHATSAPP_DISPLAY}
                </a>
              </li>
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="break-all hover:text-foreground">
                  {SUPPORT_EMAIL}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} IziTopUp. {tr("Tous droits réservés.", "Tout dwa rezève.")}
          </p>
          <p>
            Developed by{" "}
            <a
              href="https://lujensp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-foreground hover:text-primary hover:underline"
            >
              LujensP
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
