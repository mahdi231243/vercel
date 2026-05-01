export const config = { runtime: "edge" };

const UPSTREAM_SERVICE = (process.env.TARGET_DOMAIN || "").trim().replace(/\/$/, "");

const DISALLOWED_HEADERS = [
  "host",
  "connection",
  "x-vercel-id",
  "x-vercel-proxy-signature",
  "x-forwarded-host",
  "cf-ray",
  "forwarded"
];

export default async function gatewayHandler(request) {
  if (!UPSTREAM_SERVICE) {
    return new Response(JSON.stringify({ error: "Configuration Missing" }), {
      status: 500,
      headers: { "content-type": "application/json" }
    });
  }

  try {
    const incomingUrl = new URL(request.url);
    const targetPath = `${UPSTREAM_SERVICE}${incomingUrl.pathname}${incomingUrl.search}`;

    const proxyHeaders = new Headers();
    let originalIp = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for");

    request.headers.forEach((value, key) => {
      const normalizedKey = key.toLowerCase();
      
      if (normalizedKey.startsWith("x-vercel-") || DISALLOWED_HEADERS.includes(normalizedKey)) {
        return;
      }
      
      proxyHeaders.set(key, value);
    });

    if (originalIp) {
      proxyHeaders.set("X-Forwarded-For", originalIp.split(',')[0].trim());
    }

    const requestOptions = {
      method: request.method,
      headers: proxyHeaders,
      redirect: "manual",
      ...(request.body && { body: request.body, duplex: 'half' })
    };

    return await fetch(targetPath, requestOptions);
  } catch (error) {
    return new Response("Internal Service Error", { status: 502 });
  }
}