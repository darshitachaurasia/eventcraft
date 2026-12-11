import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { HomePage } from "../pages/HomePage";

const queryClient = new QueryClient();
const DesignPreview = import.meta.env.DEV
  ? lazy(() => import("../pages/DesignPreview"))
  : null;

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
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
    </QueryClientProvider>
  );
}
