import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { App } from "../App.js";
import { AuthProvider } from "../lib/auth.js";
import { ThemeProvider } from "../lib/theme.js";
import type { Me } from "../lib/types.js";
import { installFetch, type MockRoute, type RequestLog } from "./fetch-mock.js";

function meRoute(me: Me | null): MockRoute {
  return {
    method: "GET",
    path: "/api/auth/me",
    respond: () =>
      me
        ? { body: me }
        : {
            status: 401,
            body: { error: { code: "UNAUTHENTICATED", message: "Authentication required" } },
          },
  };
}

function newQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
}

export function renderApp(options: {
  route?: string;
  me: Me | null;
  routes?: MockRoute[];
}): RenderResult & { calls: RequestLog[] } {
  const { calls } = installFetch([...(options.routes ?? []), meRoute(options.me)]);
  const result = render(
    <QueryClientProvider client={newQueryClient()}>
      <ThemeProvider>
        <MemoryRouter initialEntries={[options.route ?? "/"]}>
          <AuthProvider>
            <App />
            <Toaster theme="light" />
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return { ...result, calls };
}

export function renderWithAuth(
  ui: ReactNode,
  options: { me: Me | null; route?: string; routes?: MockRoute[] },
): RenderResult & { calls: RequestLog[] } {
  const { calls } = installFetch([...(options.routes ?? []), meRoute(options.me)]);
  const result = render(
    <QueryClientProvider client={newQueryClient()}>
      <ThemeProvider>
        <MemoryRouter initialEntries={[options.route ?? "/"]}>
          <AuthProvider>{ui}</AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return { ...result, calls };
}
