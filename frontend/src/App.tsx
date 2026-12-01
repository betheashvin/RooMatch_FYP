import { lazy, Suspense, useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { Editor } from "./editor/Editor";
import { Home } from "./home/Home";
import { AuthPage } from "./auth/AuthPage";
import { PasswordRecovery } from "./auth/PasswordRecovery";
import { RequireAuth } from "./auth/AuthContext";
import { Dashboard } from "./dashboard/Dashboard";
import { CatalogPage } from "./catalog/CatalogPage";

const AdminDashboard = lazy(() => import("./admin/AdminDashboard"));

export default function App() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const frame = window.requestAnimationFrame(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/catalog" element={<CatalogPage />} />

      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
      <Route
        path="/verify-email"
        element={<AuthPage key="verify" mode="verify" />}
      />
      <Route
        path="/forgot-password"
        element={<PasswordRecovery key="forgot" mode="request" />}
      />
      <Route
        path="/reset-password"
        element={<PasswordRecovery key="reset" mode="reset" />}
      />
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />
      <Route
        path="/admin/login"
        element={<AuthPage key="admin-login" mode="login" admin />}
      />
      <Route
        path="/admin/*"
        element={
          <RequireAuth loginPath="/admin/login">
            <Suspense
              fallback={
                <main
                  className="min-h-screen bg-cream p-6 text-ink"
                  role="status"
                >
                  Loading Admin Dashboard...
                </main>
              }
            >
              <AdminDashboard />
            </Suspense>
          </RequireAuth>
        }
      />
      <Route
        path="/studio"
        element={
          <RequireAuth allowGuest>
            <Editor />
          </RequireAuth>
        }
      />
      <Route
        path="/studio/:layoutId"
        element={
          <RequireAuth>
            <Editor />
          </RequireAuth>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-forest-800 px-6 text-center text-cream">
      <h1 className="font-serif text-4xl font-semibold">Page not found</h1>
      <p className="text-sage">The page you're looking for isn't available.</p>
      <Link
        to="/"
        className="rounded-lg bg-terracotta px-5 py-3 font-medium text-cream hover:bg-terracotta-600"
      >
        Back to home
      </Link>
    </main>
  );
}
