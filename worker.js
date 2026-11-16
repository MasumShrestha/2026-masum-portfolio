// Tiny server-side handler so the Resend API key never touches the
// browser or the (public) repo. Everything except /api/contact falls
// straight through to the static site, with security headers added.

const SITE = "https://masumshrestha.com.np";

// On every response: no MIME sniffing, no framing (clickjacking), HTTPS only, minimal referrer.
const BASE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()"
};

// The home page only loads Google Fonts from outside; its scripts and styles are inline or same-origin.
// (/old and /bodhi are older pages with their own needs, so they get the base headers only.)
const HOME_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'"
].join("; ");

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") return json({ success: false, message: "Method not allowed." }, 405);
      return handleContact(request, env);
    }

    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(BASE_HEADERS)) out.headers.set(k, v);
    if (url.pathname === "/" || url.pathname === "/index.html") out.headers.set("Content-Security-Policy", HOME_CSP);
    return out;
  }
};

async function handleContact(request, env) {
  // Browsers send Origin on a POST: only accept the form from this site. (The Errorlog Worker calls in
  // through a service binding, which sends no Origin.)
  const origin = request.headers.get("Origin");
  if (origin && origin !== SITE) return json({ success: false, message: "Not allowed." }, 403);

  // A few messages a minute per visitor is plenty; this stops anyone burning the free Resend quota.
  if (env.CONTACT_LIMIT) {
    const ip = request.headers.get("CF-Connecting-IP") || "service";
    const { success } = await env.CONTACT_LIMIT.limit({ key: ip });
    if (!success) return json({ success: false, message: "Too many messages, try again in a minute." }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, message: "Invalid request body." }, 400);
  }
  if (!body || typeof body !== "object") return json({ success: false, message: "Invalid request body." }, 400);

  if (body.type === "errorlog-access") return handleAccess(body, env);

  const name = (body.name || "").toString().trim().slice(0, 200);
  const email = (body.email || "").toString().trim().slice(0, 200);
  const message = (body.message || "").toString().trim().slice(0, 5000);

  if (!name || !message || !validEmail(email)) {
    return json({ success: false, message: "Missing required fields." }, 400);
  }

  return send(env, {
    reply_to: email,
    subject: `Portfolio contact from ${name.replace(/[\r\n]+/g, " ")}`,
    html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p>
           <p><strong>Email:</strong> ${escapeHtml(email)}</p>
           <p><strong>Message:</strong><br>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`
  });
}

// Errorlog access request from the Errorlog landing page: just an email address.
async function handleAccess(body, env) {
  const email = (body.email || "").toString().trim().slice(0, 200);
  if (!validEmail(email)) {
    return json({ success: false, message: "Invalid email." }, 400);
  }
  return send(env, {
    reply_to: email,
    subject: `Errorlog access request from ${email}`,
    html: `<p>Someone asked for access to Errorlog from errorlog.masumshrestha.com.np.</p>
           <p><strong>Email:</strong> ${escapeHtml(email)}</p>
           <p>Send them an invite from the dashboard (People).</p>`
  });
}

async function send(env, { reply_to, subject, html }) {
  if (!env.RESEND_API_KEY) {
    return json({ success: false, message: "Form is not configured yet." }, 500);
  }
  const upstream = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: "Portfolio Contact <onboarding@resend.dev>",
      to: "fpmasum7@gmail.com",
      reply_to,
      subject,
      html
    })
  });
  if (!upstream.ok) {
    // Resend's own error text stays in the logs, not in the response.
    console.error("Resend error", upstream.status, await upstream.text().catch(() => ""));
    return json({ success: false, message: "Send failed." }, 502);
  }
  return json({ success: true }, 200);
}

const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
