interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}
// Trigger Cloudflare preview rebuild
const BACKEND = "https://strset-production-ffb6f65a.up.railway.app";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const target = new URL(
        url.pathname + url.search,
        BACKEND
      );

      const headers = new Headers(request.headers);
      headers.delete("host");

      const proxyRequest = new Request(target, {
        method: request.method,
        headers,
        body:
          request.method === "GET" || request.method === "HEAD"
            ? null
            : request.body,
        redirect: "manual",
      });

      const response = await fetch(proxyRequest);
      const responseHeaders = new Headers(response.headers);
      responseHeaders.set("Cache-Control", "no-store");

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
      });
    } 

    return env.ASSETS.fetch(request);
  },
};
