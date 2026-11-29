import { SITE_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_E164 } from "@/lib/contact";

/** Canonical link for a public page, so search engines index one URL per page. */
export function canonical(path: string) {
  return [{ rel: "canonical", href: `${SITE_URL}${path}` }];
}

/** og:url meta for a public page. */
export function ogUrl(path: string) {
  return { property: "og:url", content: `${SITE_URL}${path}` };
}

/** Pages that should never show up in search results (login, account, checkout…). */
export const NOINDEX = { name: "robots", content: "noindex, nofollow" };

/** Site-wide structured data: who IziTopUp is and how to reach support. */
export const ORGANIZATION_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "IziTopUp",
      url: SITE_URL,
      logo: `${SITE_URL}/IziTopUp-logo.png`,
      email: SUPPORT_EMAIL,
      areaServed: "HT",
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          telephone: SUPPORT_WHATSAPP_E164,
          email: SUPPORT_EMAIL,
          areaServed: "HT",
          availableLanguage: ["French", "Haitian Creole"],
        },
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "IziTopUp",
      url: SITE_URL,
      inLanguage: "fr-HT",
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/boutique?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
});
