// Shared by /api/readiness and /api/intake. Not a route: it exports no onRequest handler.
export const ZOHO_URL = "https://crm.zoho.com/crm/WebToLeadForm";

// Web-to-Lead accepts a form by sending the browser back to returnURL (a redirect, or a 200 page that
// redirects). Error pages and redirects anywhere else mean the lead was not created. The target is
// compared as a parsed URL (exact origin and path), and on a 200 page only a redirect counts, not a
// mere link back, so an error page that offers "return to site" is not read as success.
export function zohoResult(status, location, body, returnUrl) {
  const back = (u) => {
    try { const a = new URL(u, ZOHO_URL), b = new URL(returnUrl); return a.origin === b.origin && a.pathname.replace(/\/$/, "") === b.pathname; }
    catch (e) { return false; }
  };
  if (status >= 300 && status < 400) {
    if (back(location)) return { accepted: true, status, detail: "redirect" };
    let host = ""; try { host = new URL(location, ZOHO_URL).host + new URL(location, ZOHO_URL).pathname; } catch (e) {}
    return { accepted: false, status, detail: "redirect:" + (host || "none").slice(0, 100) };
  }
  if (status >= 200 && status < 300) {
    const redirects = String(body).matchAll(/(?:http-equiv=["']?refresh["']?[^>]*?url=|location(?:\.href)?\s*=\s*|location\.(?:replace|assign)\(\s*)["']?(https?:\/\/[^"'\s;>)]+)/gi);
    for (const m of redirects) if (back(m[1])) return { accepted: true, status, detail: "page" };
    const t = String(body).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return { accepted: false, status, detail: "page:" + t.slice(0, 100) };
  }
  return { accepted: false, status, detail: "http" };
}

// The part of a result that is safe to log: the start of an unexpected page could echo visitor input.
export function safeDetail(r) {
  return r.detail.startsWith("redirect:") ? r.detail : r.detail.split(":")[0];
}
