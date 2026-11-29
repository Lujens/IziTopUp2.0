import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// MonCash's Alert URL is fixed in their portal as
// https://izitopups.com/api/payments/index.php?action=moncash-webhook and can't be edited, but the
// PHP API lives on api.izitopups.com. Forward that one request there (the API re-verifies the
// payment with MonCash itself, so this carries no trust).
const MONCASH_ALERT_PATH = "/api/payments/index.php";

function isMoncashAlert(url: URL): boolean {
  return (
    url.pathname === MONCASH_ALERT_PATH && url.searchParams.get("action") === "moncash-webhook"
  );
}

async function forwardMoncashAlert(request: Request, url: URL): Promise<Response> {
  try {
    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);

    const upstream = await fetch(`https://api.izitopups.com${MONCASH_ALERT_PATH}${url.search}`, {
      method: request.method,
      headers,
      // Don't follow the API's redirect for browsers: hand it back so the customer's browser
      // lands on the return page.
      redirect: "manual",
      ...(hasBody ? { body: await request.text() } : {}),
    });
    const responseHeaders = new Headers({
      "content-type": upstream.headers.get("content-type") ?? "application/json",
    });
    const location = upstream.headers.get("location");
    if (location) responseHeaders.set("location", location);
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("MonCash alert forwarding failed", error);
    return new Response(JSON.stringify({ received: false }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  }
}

// ── /sitemap.xml ──
// Built from the products API so new games appear in search engines without a redeploy.
const SITE = "https://izitopups.com";
const STATIC_PAGES = ["/", "/boutique", "/faq", "/contact"];
const SITEMAP_TTL_MS = 60 * 60 * 1000;
let sitemapCache: { xml: string; at: number } | undefined;

async function gameSlugs(): Promise<string[]> {
  const res = await fetch("https://api.izitopups.com/api/products/index.php?action=list");
  const json = (await res.json()) as { data?: { products?: Array<{ slug?: unknown }> } };
  return (json.data?.products ?? [])
    .map((p) => (typeof p.slug === "string" ? p.slug : ""))
    .filter((slug) => /^[a-z0-9-]+$/i.test(slug));
}

async function sitemapResponse(): Promise<Response> {
  if (!sitemapCache || Date.now() - sitemapCache.at > SITEMAP_TTL_MS) {
    let slugs: string[] = [];
    try {
      slugs = await gameSlugs();
    } catch (error) {
      console.error("sitemap: could not load products", error);
    }
    const urls = [...STATIC_PAGES, ...slugs.map((slug) => `/jeu/${slug}`)]
      .map((path) => `  <url><loc>${SITE}${path === "/" ? "" : path}</loc></url>`)
      .join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
    // Only cache a sitemap that includes the games, so an API hiccup isn't cached for an hour.
    if (slugs.length > 0) sitemapCache = { xml, at: Date.now() };
    else return xmlResponse(xml);
  }
  return xmlResponse(sitemapCache.xml);
}

function xmlResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const url = new URL(request.url);
    if (isMoncashAlert(url)) return forwardMoncashAlert(request, url);
    if (url.pathname === "/sitemap.xml") return sitemapResponse();

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
