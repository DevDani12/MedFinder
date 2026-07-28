import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import NewHome from "./pages/NewHome";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/AdminLogin";
import PharmacyRegister from "./pages/PharmacyRegister";
import PharmacyLogin from "./pages/PharmacyLogin";
import PharmacyDashboard from "./pages/PharmacyDashboard";

function AdminRoute({ children }) {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/admin/login" replace />;
  return children;
}

function PharmacyRoute({ children }) {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/pharmacy/login" replace />;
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
        <Route path="/" element={<NewHome />} />
        <Route path="/home" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
