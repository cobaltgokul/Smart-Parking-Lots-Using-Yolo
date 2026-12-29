import { useEffect } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { Header } from "@/components/Header";
import { SessionProvider, useSession } from "@/lib/session";
import Auth from "@/pages/Auth";
import Bookings from "@/pages/Bookings";
import Dashboard from "@/pages/Dashboard";
import Landing from "@/pages/Landing";
import LocationPage from "@/pages/Location";
import NotFound from "@/pages/NotFound";
import Scan from "@/pages/Scan";
import Ticket from "@/pages/Ticket";

function ScrollToTop() {
  const { pathname } = useLocation();
  // Braces matter: newer browsers return a promise from scrollTo, which an effect must not return.
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function SignedIn() {
  const { person, loading } = useSession();
  if (loading) return null;
  if (!person) return <Navigate to="/login" replace />;
  return (
    <>
      <Header />
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}

function SignedOut() {
  const { person, loading } = useSession();
  if (loading) return null;
  // Guests in demo mode can still open the sign-in pages.
  if (person && !person.demo) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ScrollToTop />
        <Routes>
          <Route element={<SignedOut />}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Auth key="login" mode="login" />} />
            <Route path="/register" element={<Auth key="register" mode="register" />} />
          </Route>
          <Route element={<SignedIn />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/location/:id" element={<LocationPage />} />
            <Route path="/scan/:locationId/:areaId" element={<Scan />} />
            <Route path="/ticket/:id" element={<Ticket />} />
            <Route path="/bookings" element={<Bookings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" toastOptions={{ className: "toast" }} />
    </SessionProvider>
  );
}
