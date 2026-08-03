// Tiny server-side handler so the Resend API key never touches the
// browser or the (public) repo. Everything except /api/contact falls
// straight through to the static site.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/contact" && request.method === "POST") {
      return handleContact(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};

async function handleContact(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, message: "Invalid request body." }, 400);
  }

  const name = (body.name || "").toString().slice(0, 200);
  const email = (body.email || "").toString().slice(0, 200);
  const message = (body.message || "").toString().slice(0, 5000);

  if (!name || !email || !message) {
    return json({ success: false, message: "Missing required fields." }, 400);
  }

  if (!env.RESEND_API_KEY) {
    return json({ success: false, message: "Form is not configured yet." }, 500);
  }

  const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const upstream = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: "Portfolio Contact <onboarding@resend.dev>",
      to: "fpmasum7@gmail.com",
      reply_to: email,
      subject: `Portfolio contact from ${name}`,
      html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p>
             <p><strong>Email:</strong> ${escapeHtml(email)}</p>
             <p><strong>Message:</strong><br>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`
    })
  });

  const data = await upstream.json();
  if (!upstream.ok) {
    return json({ success: false, message: data.message || "Send failed" }, upstream.status);
  }
  return json({ success: true }, 200);
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
