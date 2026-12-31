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
    const page = plain(body);
    const redirects = page.matchAll(/(?:http-equiv=["']?refresh["']?[^>]*?url=|location(?:\.href)?\s*=\s*|location\.(?:replace|assign)\(\s*)["']?(https?:\/\/[^"'\s;>)]+)/gi);
    for (const m of redirects) if (back(m[1])) return { accepted: true, status, detail: "page" };
    // Since December 2026 the address sits in an attribute that Zoho's script reads: <... x-action="x-self" x-url="https://...">.
    const attributes = page.matchAll(/[\w-]+-action=["'][\w-]+-self["']\s[^<>]*?[\w-]+-url=["'](https?:\/\/[^"'\s<>]+)["']/gi);
    for (const m of attributes) if (back(m[1])) return { accepted: true, status, detail: "attribute" };
    const t = page.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return { accepted: false, status, detail: "page" + shape(page, returnUrl) + ":" + t.slice(0, 100) };
  }
  return { accepted: false, status, detail: "http" };
}

// Zoho may write the return address escaped for script or HTML (https:\/\/, \x2F, \u002F, &#x2F;).
// Only the characters of an address are decoded, so escaped visitor input cannot turn into markup.
function plain(body) {
  const ch = (n, m) => ("/:.-?&".includes(String.fromCharCode(n)) ? String.fromCharCode(n) : m);
  return String(body)
    .replace(/&#x([0-9a-f]{1,6});|\\x([0-9a-f]{2})|\\u([0-9a-f]{4})/gi, (m, a, b, c) => ch(parseInt(a || b || c, 16), m))
    .replace(/&#(\d{1,7});/g, (m, d) => ch(Number(d), m))
    .replace(/\\\//g, "/").replace(/&amp;/gi, "&");
}

// Fixed words describing a page we did not recognize, so the log says what to look for without quoting it.
function shape(page, returnUrl) {
  const has = [["return", page.includes(new URL(returnUrl).pathname)], ["location", /location/i.test(page)],
    ["refresh", /http-equiv=["']?refresh/i.test(page)], ["form", /<form/i.test(page)], ["script", /<script/i.test(page)],
    ["empty", !page.trim()]].filter((x) => x[1]).map((x) => x[0]);
  return "[" + has.join(",") + "]" + around(page, new URL(returnUrl).pathname);
}

// The code around each place the return address appears, to show how Zoho sends the browser back. Only
// these code words and punctuation are kept and any other word becomes "x", so no visitor input is logged.
function around(page, path) {
  const known = /^(?:window|location|document|self|top|parent|opener|open|href|url|refresh|content|meta|http|https|equiv|assign|replace|navigate|setTimeout|function|return|returnURL|var|let|const|if|script|form|action|method|input|hidden|name|value|type|submit|a|target|_self|_top|_parent)$/i;
  const out = [];
  for (let i = page.indexOf(path); i >= 0 && out.length < 3; i = page.indexOf(path, i + path.length))
    out.push((page.slice(Math.max(0, i - 90), i) + "@" + page.slice(i + path.length, i + path.length + 20))
      .replace(/[^\s\x21-\x7e]|:/g, " ").replace(/\w+/g, (w) => (known.test(w) ? w : "x")).replace(/\s+/g, " ").trim());
  return out.map((o) => "{" + o + "}").join("");
}

// The part of a result that is safe to log: the start of an unexpected page could echo visitor input.
export function safeDetail(r) {
  return r.detail.startsWith("redirect:") ? r.detail : r.detail.split(":")[0];
}
