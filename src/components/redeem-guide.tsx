import { ExternalLink, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SUPPORT_WHATSAPP_URL } from "@/lib/contact";
import { useI18n } from "@/lib/i18n";
import { findRedeemGuide } from "@/lib/redeem-guides";

/** Step-by-step instructions for using a delivered code, chosen from the order's game. */
export function RedeemGuideCard({
  productName,
  productSlug,
}: {
  productName?: unknown;
  productSlug?: unknown;
}) {
  const { lang } = useI18n();
  const guide = findRedeemGuide({ name: productName, slug: productSlug });
  const title =
    lang === "ht"
      ? `Kijan pou itilize kòd ${guide.game} ou a`
      : `Comment utiliser ton code ${guide.game}`;

  return (
    <section className="mt-6 rounded-2xl border border-border p-5 sm:p-6">
      <h2 className="text-base font-extrabold">{title.replace(/\s+/g, " ").trim()}</h2>
      <ol className="mt-4 space-y-3">
        {guide.steps.map((step, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {i + 1}
            </span>
            <span className="pt-0.5 text-muted-foreground">{step[lang] ?? step.fr}</span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap gap-3">
        {guide.url && (
          <Button asChild className="rounded-2xl font-bold">
            <a href={guide.url} target="_blank" rel="noopener noreferrer">
              {guide.urlLabel?.[lang] ?? guide.urlLabel?.fr ?? "Ouvrir"}
              <ExternalLink className="ml-1.5 h-4 w-4" />
            </a>
          </Button>
        )}
        <Button asChild variant="outline" className="rounded-2xl font-bold">
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="mr-1.5 h-4 w-4" />
            {lang === "ht" ? "Bezwen èd ? WhatsApp" : "Besoin d'aide ? WhatsApp"}
          </a>
        </Button>
      </div>
    </section>
  );
}
