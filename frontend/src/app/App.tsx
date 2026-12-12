import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { AppLayout } from "../components/layout/AppLayout";
import { AdminPage } from "../features/admin/AdminPage";
import { AuthPage } from "../features/auth/AuthPage";
import { RequireSession } from "../features/auth/RequireSession";
import { SessionProvider } from "../features/auth/session";
import { EventsPage } from "../features/events/EventsPage";
import { BookingsPage } from "../features/bookings/BookingsPage";
import { HomePage } from "../pages/HomePage";

const DesignPreview = import.meta.env.DEV
  ? lazy(() => import("../pages/DesignPreview"))
  : null;

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, networkMode: "always" },
          // A user action must report failure rather than wait to submit on reconnect.
          mutations: { retry: false, networkMode: "always" },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<AuthPage key="login" />} />
              <Route
                path="/register"
                element={<AuthPage key="register" register />}
              />
              <Route element={<RequireSession />}>
                <Route path="/events" element={<EventsPage />} />
                <Route path="/bookings" element={<BookingsPage />} />
              </Route>
              <Route element={<RequireSession admin />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>
            {DesignPreview && (
              <Route
                path="/design-preview"
                element={
                  <Suspense fallback={<p role="status">Loading preview…</p>}>
                    <DesignPreview />
                  </Suspense>
                }
              />
            )}
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </QueryClientProvider>
  );
}
