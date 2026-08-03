// Tiny server-side handler so the Web3Forms access key never touches the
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

  if (!env.WEB3FORMS_ACCESS_KEY) {
    return json({ success: false, message: "Form is not configured yet." }, 500);
  }

  const payload = {
    access_key: env.WEB3FORMS_ACCESS_KEY,
    subject: `Portfolio contact from ${name}`,
    from_name: name,
    name,
    email,
    message,
    to: "fpmasum7@gmail.com"
  };

  const upstream = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await upstream.json();
  return json(data, upstream.status);
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
