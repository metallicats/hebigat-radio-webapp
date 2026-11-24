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

    // Proxy Subwave API and DJ persona avatars directly through the edge Worker
    if (pathname.startsWith("/api/") || pathname.startsWith("/persona-avatar/")) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      headers.set("Origin", SUBWAVE_ORIGIN);
      headers.set("Referer", `${SUBWAVE_ORIGIN}/`);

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

    // Redirect direct stream mounts (for external players like VLC/foobar2000)
    if (
      pathname === "/stream.flac" ||
      pathname === "/stream.mp3" ||
      pathname === "/stream.opus" ||
      pathname === "/stream.aac"
    ) {
      return Response.redirect(`${SUBWAVE_ORIGIN}${pathname}${search}`, 302);
    }

    // Serve static assets
    return env.ASSETS.fetch(request);
  }
};
