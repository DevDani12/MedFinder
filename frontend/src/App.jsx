import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import NewHome from "./pages/NewHome";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/AdminLogin";
import PharmacyRegister from "./pages/PharmacyRegister";
import PharmacyLogin from "./pages/PharmacyLogin";
import PharmacyDashboard from "./pages/PharmacyDashboard";
import CustomerLogin from "./pages/CustomerLogin";
import CustomerRegister from "./pages/CustomerRegister";
import CustomerProfile from "./pages/CustomerProfile";
import MyReservations from "./pages/MyReservations";
import Notifications from "./pages/Notifications";
import { useAuth } from "./context/AuthContext";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function AdminRoute({ children }) {
  const token = localStorage.getItem("token");
  const storedUser = getStoredUser();
  if (!token || !storedUser || storedUser.role !== "admin") return <Navigate to="/admin/login" replace />;
  return children;
}

function PharmacyRoute({ children }) {
  const token = localStorage.getItem("token");
  const storedUser = getStoredUser();
  if (!token || !storedUser || storedUser.role !== "pharmacy") return <Navigate to="/pharmacy/login" replace />;
  return children;
}

function CustomerRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

function AnyUserRoute({ children }) {
  const token = localStorage.getItem("token");
  const storedUser = getStoredUser();
  if (!token || !storedUser) return <Navigate to="/login" replace />;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
        <Route path="/pharmacy/register" element={<PharmacyRegister />} />
        <Route path="/pharmacy/login" element={<PharmacyLogin />} />
        <Route path="/pharmacy/dashboard" element={<PharmacyRoute><PharmacyDashboard /></PharmacyRoute>} />
        <Route path="/login" element={<CustomerLogin />} />
        <Route path="/register" element={<CustomerRegister />} />
        <Route path="/profile" element={<CustomerRoute><CustomerProfile /></CustomerRoute>} />
        <Route path="/my-reservations" element={<CustomerRoute><MyReservations /></CustomerRoute>} />
        <Route path="/notifications" element={<AnyUserRoute><Notifications /></AnyUserRoute>} />
        <Route path="/" element={<NewHome />} />
        <Route path="/home" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
