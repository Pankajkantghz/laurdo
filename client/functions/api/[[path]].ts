type PagesContext = {
  request: Request;
  env: { API_ORIGIN?: string };
};

// Keep browser session and CSRF cookies on the Pages origin.
export async function onRequest({ request, env }: PagesContext): Promise<Response> {
  let origin: URL;
  try {
    origin = new URL(env.API_ORIGIN ?? "");
    if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) throw new Error();
  } catch {
    return new Response("API origin is not configured", { status: 503 });
  }
  const incoming = new URL(request.url);
  const target = new URL(`${incoming.pathname}${incoming.search}`, origin);
  const headers = new Headers(request.headers);
  headers.delete("host");
  try {
    return await fetch(new Request(target, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      redirect: "manual",
    }));
  } catch {
    return new Response("API is temporarily unavailable", { status: 502 });
  }
}
