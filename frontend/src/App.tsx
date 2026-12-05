import { Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import Layout from "@/components/Layout";
import { RequireRole } from "@/lib/auth";
import Landing from "@/pages/Landing";
import SignInPage from "@/pages/SignIn";
import SignUpPage from "@/pages/SignUp";
import Onboarding from "@/pages/Onboarding";
import Donations from "@/pages/Donations";
import HotelDashboard from "@/pages/HotelDashboard";
import NgoDashboard from "@/pages/NgoDashboard";
import VolunteerDashboard from "@/pages/VolunteerDashboard";
import AdminDashboard from "@/pages/AdminDashboard";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <ClerkAuthProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/donations" element={<Donations />} />
          <Route path="/sign-in/*" element={<SignInPage />} />
          <Route path="/sign-up/*" element={<SignUpPage />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route
            path="/hotel"
            element={
              <RequireRole role="hotel">
                <HotelDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/ngo"
            element={
              <RequireRole role="ngo">
                <NgoDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/volunteer"
            element={
              <RequireRole role="volunteer">
                <VolunteerDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireRole role="admin">
                <AdminDashboard />
              </RequireRole>
            }
          />
        </Routes>
      </Layout>
      <Toaster richColors position="bottom-right" />
    </ClerkAuthProvider>
  );
}
