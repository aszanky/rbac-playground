import { vi } from "vitest";

export interface MockResponse {
  status?: number;
  body?: unknown;
}

export interface MockRoute {
  method?: string;
  path: string | RegExp;
  respond: (body: unknown, url: URL) => MockResponse | Promise<MockResponse>;
}

export interface RequestLog {
  method: string;
  path: string;
  body: unknown;
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function installFetch(routes: MockRoute[]): { calls: RequestLog[] } {
  const calls: RequestLog[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw, "http://localhost");
    const method = (init?.method ?? "GET").toUpperCase();
    let body: unknown;
    if (typeof init?.body === "string") {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = init.body;
      }
    }
    calls.push({ method, path: url.pathname + url.search, body });

    const route = routes.find((candidate) => {
      const routeMethod = candidate.method ?? "GET";
      if (routeMethod !== method) {
        return false;
      }
      return typeof candidate.path === "string"
        ? candidate.path === url.pathname
        : candidate.path.test(url.pathname);
    });

    if (!route) {
      return jsonResponse(
        { error: { code: "NOT_FOUND", message: "No mock for " + method + " " + url.pathname } },
        404,
      );
    }

    const result = await route.respond(body, url);
    const status = result.status ?? 200;
    if (status === 204) {
      return new Response(null, { status });
    }
    return jsonResponse(result.body ?? null, status);
  });

  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}
