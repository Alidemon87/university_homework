// Init test module
// version 3.0.0.1
// Last Update : 2025-04-29
// For Internal Use only
// this is test for my univercity
// Todo: add rate limiting later
// Backend target URL from environment variable
const BACKEND_URL = (Netlify.env.get("SITE_API") || "").replace(/\/$/, "");

// Headers to be removed from the request
const REMOVE_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
]);

// Main edge function handler
export default async function fetchHandler(request) {
  // Check if backend URL is configured
  if (!BACKEND_URL) {
    return new Response("SITE_API missing", { status: 500 });
  }

  try {
    // Construct full target URL
    const url = new URL(request.url);
    const targetUrl = BACKEND_URL + url.pathname + url.search;

    // Prepare headers
    const headers = new Headers();
    let visitorIP = null;

    // Filter request headers
    for (const [key, value] of request.headers) {
      const k = key.toLowerCase();
      if (REMOVE_HEADERS.has(k)) continue;
      if (k.startsWith("x-nf-")) continue;
      if (k.startsWith("x-netlify-")) continue;
      if (k === "x-real-ip") {
        visitorIP = value;
        continue;
      }
      if (k === "x-forwarded-for") {
        if (!visitorIP) visitorIP = value;
        continue;
      }
      headers.set(k, value);
    }

    // Forward client IP
    if (visitorIP) headers.set("x-forwarded-for", visitorIP);

    // Determine HTTP method and body presence
    const method = request.method;
    const hasBody = method !== "GET" && method !== "HEAD";

    // Fetch options
    const fetchOptions = {
      method,
      headers,
      redirect: "manual",
    };

    if (hasBody) {
      fetchOptions.body = request.body;
    }

    // Send request to backend
    const upstream = await fetch(targetUrl, fetchOptions);

    // Prepare response headers
    const responseHeaders = new Headers();
    for (const [key, value] of upstream.headers) {
      if (key.toLowerCase() === "transfer-encoding") continue;
      responseHeaders.set(key, value);
    }

    // Return response
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    // Handle errors
    return new Response("Gateway Timeout", { status: 502 });
  }
}

//only test
//for my school