const SUBWAVE_ORIGIN = "https://radio.didaskitchen.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, search } = url;

    // Handle CORS preflight cleanly
    if (request.method === "OPTIONS" && pathname.startsWith("/api/")) {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Station-Auth, X-Subwave-Console"
        }
      });
    }

    const clientIp =
      request.headers.get("CF-Connecting-IP") ||
      (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
      "";

    // Proxy IRC WebSocket (/irc and /irc/*) to Oracle VPS origin
    // Preserves browser Origin header so UnrealIRCd enforces set::websocket::allowed-origins
    if (pathname === "/irc" || pathname.startsWith("/irc/")) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      if (clientIp) {
        headers.set("X-Real-IP", clientIp);
        headers.set("X-Forwarded-For", clientIp);
        headers.set("CF-Connecting-IP", clientIp);
      }
      return fetch(targetUrl, {
        method: request.method,
        headers,
        redirect: "manual"
      });
    }

    // Proxy self-hosted Gamja Web IRC UI (/chat and /chat/*)
    if (pathname === "/chat" || pathname.startsWith("/chat/")) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      if (clientIp) {
        headers.set("X-Real-IP", clientIp);
        headers.set("X-Forwarded-For", clientIp);
        headers.set("CF-Connecting-IP", clientIp);
      }
      const upstream = await fetch(targetUrl, {
        method: request.method,
        headers,
        redirect: "follow"
      });
      const resHeaders = new Headers(upstream.headers);
      resHeaders.set(
        "Content-Security-Policy",
        "frame-ancestors 'self' https://radio.hebigat.com;"
      );
      resHeaders.set("X-Content-Type-Options", "nosniff");
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: resHeaders
      });
    }

    // Proxy Subwave API, DJ persona avatars, and live audio stream mounts through the origin
    // while forwarding real client IP headers for sub-wave-ratelimit enforcement
    if (
      pathname.startsWith("/api/") ||
      pathname.startsWith("/persona-avatar/") ||
      pathname === "/stream.flac" ||
      pathname === "/stream.mp3" ||
      pathname === "/stream.opus" ||
      pathname === "/stream.aac"
    ) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      headers.set("Origin", SUBWAVE_ORIGIN);
      headers.set("Referer", `${SUBWAVE_ORIGIN}/`);
      if (clientIp) {
        headers.set("X-Real-IP", clientIp);
        headers.set("X-Forwarded-For", clientIp);
        headers.set("CF-Connecting-IP", clientIp);
      }

      const init = {
        method: request.method,
        headers,
        redirect: "follow"
      };

      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      let upstream = await fetch(targetUrl, init);
      if (upstream.status === 404 && pathname.startsWith("/persona-avatar/")) {
        upstream = await fetch(`${SUBWAVE_ORIGIN}/api${pathname}${search}`, init);
      }
      const resHeaders = new Headers(upstream.headers);
      resHeaders.set("Access-Control-Allow-Origin", "*");
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: resHeaders
      });
    }

    // Serve static assets with frame-ancestors CSP hardening
    const assetRes = await env.ASSETS.fetch(request);
    const resHeaders = new Headers(assetRes.headers);
    resHeaders.set(
      "Content-Security-Policy",
      "frame-ancestors 'self' https://radio.hebigat.com;"
    );
    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers: resHeaders
    });
  }
};
