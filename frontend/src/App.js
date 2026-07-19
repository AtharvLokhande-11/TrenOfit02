import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import AuthCallback from "@/pages/AuthCallback";
import Onboarding from "@/pages/Onboarding";
import Dashboard from "@/pages/Dashboard";
import Coach from "@/pages/Coach";
import LogMeal from "@/pages/LogMeal";
import LogWorkout from "@/pages/LogWorkout";
import LogSleep from "@/pages/LogSleep";
import LogRecovery from "@/pages/LogRecovery";
import History from "@/pages/History";
import Profile from "@/pages/Profile";
import BottomNav from "@/components/BottomNav";

function Protected({ children, needsOnboarding = true }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="container"><div className="muted">Loading...</div></div>;
  if (!user) return <Navigate to="/auth" replace state={{ from: loc.pathname }} />;
  if (needsOnboarding && !user.onboarded && loc.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}

function ShellRoutes() {
  const { user } = useAuth();
  const loc = useLocation();
  const showNav = user && user.onboarded && !["/auth", "/onboarding", "/auth/callback", "/"].some(p => loc.pathname === p);
  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <Landing />} />
        <Route path="/auth" element={user ? <Navigate to="/dashboard" replace /> : <Auth />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/onboarding" element={<Protected needsOnboarding={false}><Onboarding /></Protected>} />
        <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
        <Route path="/coach" element={<Protected><Coach /></Protected>} />
        <Route path="/log/meal" element={<Protected><LogMeal /></Protected>} />
        <Route path="/log/workout" element={<Protected><LogWorkout /></Protected>} />
        <Route path="/log/sleep" element={<Protected><LogSleep /></Protected>} />
        <Route path="/log/recovery" element={<Protected><LogRecovery /></Protected>} />
        <Route path="/history" element={<Protected><History /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showNav && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ShellRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
