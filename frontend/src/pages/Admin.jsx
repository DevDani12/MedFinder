import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import LanguageSwitcher from "../components/LanguageSwitcher";
import NotificationBell from "../components/NotificationBell";
import PrescriptionViewer from "../components/PrescriptionViewer";
import useKeepInDomain from "../hooks/useKeepInDomain";

const C = {
  primary: "#008E9B",
  soft: "#12B5C6",
  dark: "#083F4D",
  deep: "#062E3A",
  mint: "#EDF6F7",
  white: "#FFFFFF",
  ink: "#1f2937",
  muted: "#6b7280",
  faint: "#9ca3af",
  line: "#e5e7eb",
};

const STATUS_STYLES = {
  PENDING: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b" },
  APPROVED: { bg: "#d1fae5", text: "#065f46", border: "#10b981" },
  REJECTED: { bg: "#fef2f2", text: "#991b1b", border: "#ef4444" },
};
const PAYMENT_STYLES = {
  PENDING: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b" },
  PROCESSING: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b" },
  PAID: { bg: "#d1fae5", text: "#065f46", border: "#10b981" },
  REJECTED: { bg: "#fef2f2", text: "#991b1b", border: "#ef4444" },
  FAILED: { bg: "#fef2f2", text: "#991b1b", border: "#ef4444" },
  CANCELLED: { bg: "#f3f4f6", text: "#6b7280", border: "#d1d5db" },
  REFUNDED: { bg: "#e0e7ff", text: "#4338ca", border: "#a5b4fc" },
};

function StatusBadge({ status }) {
  const { t } = useTranslation();
  const labels = { PENDING: t("admin.status.pending"), APPROVED: t("admin.status.approved"), REJECTED: t("admin.status.rejected") };
  const s = STATUS_STYLES[status] || {};
  return (
    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-semibold whitespace-nowrap" style={{ backgroundColor: s.bg, color: s.text, borderColor: s.border }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.text }} />
      {labels[status] || status}
    </span>
  );
}

function PaymentStatusBadge({ status }) {
  const { t } = useTranslation();
  const labels = {
    PENDING: t("payment.pending"), PROCESSING: t("payment.processing"),
    PAID: t("payment.paid"), REJECTED: t("payment.rejected"),
    FAILED: t("payment.failed"), CANCELLED: t("payment.cancelled"), REFUNDED: t("payment.refunded"),
  };
  const s = PAYMENT_STYLES[status] || {};
  return (
    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-semibold whitespace-nowrap" style={{ backgroundColor: s.bg, color: s.text, borderColor: s.border }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.text }} />
      {labels[status] || status}
    </span>
  );
}

function Avatar({ name, size = 40 }) {
  const initials = (name || "?")
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map(w => w[0]).join("").toUpperCase() || "?";
  return (
    <span className="inline-flex items-center justify-center rounded-xl font-bold shrink-0" style={{
      width: size, height: size, fontSize: size * 0.38,
      background: "linear-gradient(135deg, #008E9B 0%, #12B5C6 100%)",
      color: "#fff", boxShadow: "0 6px 14px -6px rgba(0,142,155,0.5)",
    }}>{initials}</span>
  );
}

function StatCard({ icon, label, value, bg, color, onClick, count }) {
  return (
    <button onClick={onClick} className={`rounded-2xl border p-4 text-left mf-card ${onClick ? "cursor-pointer" : "cursor-default"}`}
      style={{ backgroundColor: C.white, borderColor: C.line }}>
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: bg, color }}>
          <i className={icon}></i>
        </div>
        {count != null && count > 0 && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: "#fef2f2", color: "#dc2626" }}>{count}</span>
        )}
      </div>
      <p className="text-2xl font-extrabold mt-3 tracking-tight" style={{ color: C.dark }}>{value}</p>
      <p className="text-[11px] mt-0.5 font-medium" style={{ color: C.faint }}>{label}</p>
    </button>
  );
}

function SearchInput({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-sm" style={{ color: C.faint }}></i>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full sm:w-72 border rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none transition-all mf-card"
        style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
    </div>
  );
}

function TableShell({ children }) {
  return (
    <div className="rounded-2xl border overflow-hidden mf-card" style={{ backgroundColor: C.white, borderColor: C.line }}>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

function Th({ children, className = "" }) {
  return (
    <th className={`pb-3 pr-4 pt-3 px-4 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${className}`} style={{ color: C.faint }}>{children}</th>
  );
}

function Td({ children, className = "", style }) {
  return <td className={`py-3 pr-4 px-4 text-sm whitespace-nowrap ${className}`} style={{ color: C.ink, ...style }}>{children}</td>;
}

function EmptyRow({ colSpan, message }) {
  return (
    <tr><td colSpan={colSpan} className="py-14 text-center">
      <i className="fa-solid fa-inbox text-3xl mb-2 block" style={{ color: "#d1d5db" }}></i>
      <span className="text-sm font-medium" style={{ color: C.faint }}>{message}</span>
    </td></tr>
  );
}

function InfoRow({ label, value }) {
  return (
    <div>
      <span className="text-[11px] block mb-0.5 font-semibold uppercase tracking-wide" style={{ color: C.faint }}>{label}</span>
      <span className="text-sm" style={{ color: C.ink }}>{value || "—"}</span>
    </div>
  );
}

function PasswordHash({ hash }) {
  const [copied, setCopied] = useState(false);
  if (!hash) return <span style={{ color: C.faint }}>—</span>;
  const short = hash.length > 24 ? `${hash.slice(0, 24)}…` : hash;
  async function copy() {
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable */ }
  }
  return (
    <div className="flex items-center gap-1.5">
      <code title={hash} className="font-mono text-xs rounded-md px-2 py-1" style={{ backgroundColor: C.mint, color: C.primary, wordBreak: "break-all" }}>{short}</code>
      <button onClick={copy} className="text-xs w-6 h-6 rounded-md flex items-center justify-center transition-all hover:opacity-80" style={{ backgroundColor: copied ? "#d1fae5" : "#f3f4f6", color: copied ? "#059669" : C.muted }}>
        <i className={`fa-solid ${copied ? "fa-check" : "fa-copy"}`}></i>
      </button>
    </div>
  );
}

function PaymentModal({ payment, onClose, onApprove, onReject, loading }) {
  const { t } = useTranslation();
  if (!payment) return null;
  const r = payment.reservation;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl mf-rise" onClick={e => e.stopPropagation()} style={{ backgroundColor: C.white }}>
        <div className="flex items-center justify-between p-5 border-b sticky top-0" style={{ backgroundColor: C.white, borderColor: C.line, zIndex: 1 }}>
          <div>
            <h3 className="text-lg font-extrabold" style={{ color: C.dark }}>{t("admin.paymentDetails")}</h3>
            <p className="font-mono text-xs mt-0.5" style={{ color: C.primary }}>{payment.reservation_code}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:opacity-80" style={{ backgroundColor: C.mint, color: C.muted }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between rounded-xl px-4 py-3" style={{ backgroundColor: C.mint }}>
            <PaymentStatusBadge status={payment.status} />
            <span className="text-2xl font-extrabold" style={{ color: C.primary }}>{payment.amount} {t("search.birr")}</span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <InfoRow label={t("reserve.phone")} value={payment.patient_phone} />
            <InfoRow label={t("admin.customer")} value={r?.user ? (r.user.full_name || r.user.username || r.user.email) : "—"} />
            <InfoRow label={t("payment.method")} value={t(`payment.${payment.method.toLowerCase()}`)} />
            <InfoRow label={t("admin.medicine")} value={r?.medicine ? `${r.medicine.name}${r.medicine.dosage ? ` (${r.medicine.dosage})` : ""}` : "—"} />
            <InfoRow label={t("reserve.quantity")} value={r?.quantity} />
            <InfoRow label={t("admin.pharmacy")} value={r?.pharmacy?.name || "—"} />
            <InfoRow label={t("payment.reference")} value={payment.provider_reference || "—"} />
            <InfoRow label={t("payment.date")} value={payment.created_at ? new Date(payment.created_at).toLocaleString() : "—"} />
            <InfoRow label={t("admin.submitted")} value={r?.reservation_code || "—"} />
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <InfoRow label={t("medicine.unitPrice")} value={r?.unit_price ? `${r.unit_price} ${t("search.birr")}` : "—"} />
            <InfoRow label={t("reserve.total")} value={r?.total_amount ? `${r.total_amount} ${t("search.birr")}` : "—"} />
          </div>
          {r?.customer_message && (
            <div className="rounded-xl p-3" style={{ backgroundColor: "#f0f9fa", border: "1px solid #d4edee" }}>
              <p className="text-[11px] font-bold mb-1" style={{ color: C.primary }}>{t("reserve.message")}</p>
              <p className="text-sm" style={{ color: "#374151" }}>{r.customer_message}</p>
            </div>
          )}
          {r?.prescription_url && (
            <div className="rounded-xl p-3" style={{ backgroundColor: "#f0f9fa", border: "1px solid #d4edee" }}>
              <p className="text-[11px] font-bold mb-2" style={{ color: C.primary }}>
                <i className="fa-solid fa-file-prescription mr-1"></i>{t("reserve.prescriptionRequired")}
              </p>
              <PrescriptionViewer url={r.prescription_url} size={72} showLabel={false} />
            </div>
          )}
          {payment.rejection_reason && (
            <div className="rounded-xl p-3" style={{ backgroundColor: "#fef2f2", border: "1px solid #fecaca" }}>
              <p className="text-[11px] font-bold mb-1" style={{ color: "#dc2626" }}>{t("payment.rejectionReason")}</p>
              <p className="text-sm" style={{ color: "#991b1b" }}>{payment.rejection_reason}</p>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            {payment.status === "PENDING" && (
              <>
                <button onClick={() => onApprove(payment)} disabled={loading}
                  className="flex-1 text-white font-bold py-2.5 rounded-xl text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
                  style={{ backgroundColor: "#059669" }}>
                  {loading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-check"></i>}
                  {t("admin.approvePayment")}
                </button>
                <button onClick={onReject} disabled={loading}
                  className="flex-1 font-bold py-2.5 rounded-xl text-sm transition-all hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
                  <i className="fa-solid fa-xmark mr-1"></i>{t("admin.rejectPayment")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  useKeepInDomain("/admin", "/admin");
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [pharmacies, setPharmacies] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [users, setUsers] = useState([]);
  const [paymentsData, setPaymentsData] = useState({ summary: { pending: 0, approvedToday: 0, rejectedToday: 0, totalRevenue: 0 }, payments: [] });
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [medicineForm, setMedicineForm] = useState({ name: "", generic_name: "", dosage: "", category: "", manufacturer: "", description: "", requires_prescription: false });
  const [showAddMedicine, setShowAddMedicine] = useState(false);
  const [medicineError, setMedicineError] = useState("");

  const storedUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; }
  }, []);
  const adminName = storedUser?.full_name || storedUser?.username || storedUser?.email || "Admin";

  const pendingPharms = pharmacies.filter(p => p.status === "PENDING");

  const TABS = [
    { key: "overview", icon: "fa-solid fa-gauge-high", label: t("admin.overview") },
    { key: "pharmacies", icon: "fa-solid fa-hospital", label: t("admin.pharmacies"), badge: pendingPharms.length },
    { key: "payments", icon: "fa-solid fa-money-check-dollar", label: t("admin.paymentApprovals"), badge: paymentsData.summary.pending },
    { key: "medicines", icon: "fa-solid fa-pills", label: t("admin.medicines") },
    { key: "inventory", icon: "fa-solid fa-warehouse", label: t("admin.inventory") },
    { key: "reservations", icon: "fa-solid fa-calendar-check", label: t("admin.reservations") },
    { key: "users", icon: "fa-solid fa-users", label: t("admin.users") },
  ];

  const TAB_TITLES = {
    overview: { title: t("admin.overview"), subtitle: t("admin.welcome") },
    pharmacies: { title: t("admin.pharmacies"), subtitle: `${pharmacies.length} ${t("admin.totalPharmacies")}` },
    payments: { title: t("admin.paymentApprovals"), subtitle: `${paymentsData.summary.pending} ${t("admin.pendingPayments")}` },
    medicines: { title: t("admin.medicines"), subtitle: `${medicines.length} ${t("admin.totalMedicines")}` },
    inventory: { title: t("admin.inventory"), subtitle: `${inventory.length} ${t("admin.inventory")}` },
    reservations: { title: t("admin.reservations"), subtitle: `${reservations.length} ${t("admin.reservations")}` },
    users: { title: t("admin.users"), subtitle: `${users.length} ${t("admin.totalUsers")}` },
  };

  async function loadData() {
    setLoading(true);
    try {
      const [pharmRes, medRes, invRes, resvRes, payRes, usersRes] = await Promise.all([
        api.get("/admin/pharmacies"), api.get("/admin/medicines"),
        api.get("/admin/inventory"), api.get("/admin/reservations"),
        api.get("/admin/payments"), api.get("/admin/users"),
      ]);
      setPharmacies(pharmRes.data); setMedicines(medRes.data);
      setInventory(invRes.data); setReservations(resvRes.data);
      setPaymentsData(payRes.data); setUsers(usersRes.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadData(); }, []);

  function switchTab(key) {
    setActiveTab(key);
    setSearch("");
    setSidebarOpen(false);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/admin/login");
  }

  async function handleApprove(id, status) {
    try { await api.put(`/admin/pharmacies/${id}/status`, { status }); loadData(); }
    catch (err) { alert(err.response?.data?.error || t("common.error")); }
  }

  async function handleApprovePayment(p) {
    if (!confirm(t("admin.confirmApprovePayment"))) return;
    setActionLoading(true);
    try {
      await api.post(`/admin/payments/${p.id}/approve`);
      setSelectedPayment(null);
      loadData();
    } catch (err) { alert(err.response?.data?.error || t("common.error")); }
    finally { setActionLoading(false); }
  }

  async function handleRejectPayment() {
    if (!rejectReason.trim()) { alert(t("admin.needRejectReason")); return; }
    if (!selectedPayment) return;
    setActionLoading(true);
    try {
      await api.post(`/admin/payments/${selectedPayment.id}/reject`, { rejection_reason: rejectReason.trim() });
      setSelectedPayment(null); setShowReject(false); setRejectReason("");
      loadData();
    } catch (err) { alert(err.response?.data?.error || t("common.error")); }
    finally { setActionLoading(false); }
  }

  async function handleAddMedicine(e) {
    e.preventDefault(); setMedicineError("");
    try {
      await api.post("/admin/medicines", medicineForm);
      setShowAddMedicine(false);
      setMedicineForm({ name: "", generic_name: "", dosage: "", category: "", manufacturer: "", description: "", requires_prescription: false });
      loadData();
    } catch (err) { setMedicineError(err.response?.data?.error || t("common.error")); }
  }

  const q = search.trim().toLowerCase();

  const filteredPharmacies = pharmacies.filter(p =>
    !q || [p.name, p.city, p.address, p.phone, p.email].filter(Boolean).some(v => v.toLowerCase().includes(q)));
  const filteredPayments = paymentsData.payments.filter(p =>
    !q || [p.reservation_code, p.provider_reference, p.patient_phone,
      p.reservation?.user ? (p.reservation.user.full_name || p.reservation.user.username || p.reservation.user.email) : "",
      p.reservation?.pharmacy?.name].filter(Boolean).some(v => v.toLowerCase().includes(q)));
  const filteredMedicines = medicines.filter(m =>
    !q || [m.name, m.generic_name, m.category, m.manufacturer].filter(Boolean).some(v => v.toLowerCase().includes(q)));
  const filteredInventory = inventory.filter(i =>
    !q || [i.medicines?.name || i.medicine_name || i.name, i.pharmacies?.name || i.pharmacy_name].filter(Boolean).some(v => v.toLowerCase().includes(q)));
  const filteredReservations = reservations.filter(r =>
    !q || [r.id, r.users?.full_name || r.users?.username, r.pharmacies?.name, r.medicines?.name, r.patient_phone]
      .filter(Boolean).some(v => String(v).toLowerCase().includes(q)));
  const filteredUsers = users.filter(u =>
    !q || [u.username, u.full_name, u.email, u.phone].filter(Boolean).some(v => v.toLowerCase().includes(q)));

  const recentPayments = paymentsData.payments.slice(0, 5);

  return (
    <div className="min-h-screen" style={{ backgroundColor: C.mint, color: C.dark }}>

      {/* ---------- Sidebar (mobile overlay) ---------- */}
      <div className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-sm lg:hidden transition-opacity ${sidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`} onClick={() => setSidebarOpen(false)}></div>

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:flex`}
        style={{ background: `linear-gradient(180deg, ${C.deep} 0%, #07394A 55%, #0A5566 100%)` }}>
        <div className="flex items-center gap-3 px-5 h-20 border-b" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <img src="/logo.png" alt="MedFinder" className="w-11 h-11 rounded-xl object-cover shadow-lg" />
          <div>
            <p className="font-extrabold text-lg leading-tight text-white">MedFinder</p>
            <p className="text-[11px] font-semibold" style={{ color: "#7CE7F0" }}>{t("admin.panel")}</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="ml-auto w-8 h-8 rounded-lg flex items-center justify-center lg:hidden" style={{ backgroundColor: "rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <p className="px-5 pt-5 pb-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>{t("admin.overview")}</p>
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto no-scrollbar">
          {TABS.map(tab => {
            const active = activeTab === tab.key;
            return (
              <button key={tab.key} onClick={() => switchTab(tab.key)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${active ? "mf-shadow" : "hover:bg-white/5"}`}
                style={active
                  ? { background: "linear-gradient(120deg, #008E9B, #12B5C6)", color: "#fff" }
                  : { color: "rgba(226,232,240,0.72)" }}>
                <i className={`${tab.icon} w-5 text-center text-base ${active ? "" : "opacity-80"}`}></i>
                <span className="flex-1 text-left">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={active ? { backgroundColor: "rgba(255,255,255,0.25)", color: "#fff" } : { backgroundColor: "#fee2e2", color: "#dc2626" }}>{tab.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 space-y-1 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <Link to="/" className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:bg-white/5" style={{ color: "rgba(226,232,240,0.72)" }}>
            <i className="fa-solid fa-globe w-5 text-center text-base opacity-80"></i>
            <span>{t("admin.backToSite")}</span>
          </Link>
          <button onClick={logout} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:bg-white/5" style={{ color: "#fca5a5" }}>
            <i className="fa-solid fa-right-from-bracket w-5 text-center text-base"></i>
            <span>{t("nav.logout")}</span>
          </button>
        </div>
      </aside>

      {/* ---------- Main ---------- */}
      <div className="lg:pl-64 flex flex-col min-h-screen">

        {/* Topbar */}
        <header className="sticky top-0 z-40 border-b backdrop-blur-xl" style={{ backgroundColor: "#fffffffa", borderColor: C.line }}>
          <div className="flex items-center gap-3 px-4 sm:px-6 lg:px-8 h-20">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-colors hover:opacity-80" style={{ backgroundColor: C.mint, color: C.primary }}>
              <i className="fa-solid fa-bars"></i>
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate" style={{ color: C.dark }}>{TAB_TITLES[activeTab].title}</h1>
              <p className="text-xs mt-0.5 truncate" style={{ color: C.faint }}>{TAB_TITLES[activeTab].subtitle}</p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <LanguageSwitcher minimal />
              <NotificationBell />
              <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l" style={{ borderColor: C.line }}>
                <Avatar name={adminName} size={38} />
                <div className="max-w-[140px]">
                  <p className="text-sm font-bold truncate" style={{ color: C.dark }}>{adminName}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: C.primary }}>Admin</p>
                </div>
              </div>
              <button onClick={logout} className="w-10 h-10 rounded-xl flex items-center justify-center transition-all hover:opacity-80 sm:hidden" style={{ backgroundColor: C.mint, color: "#ef4444" }}>
                <i className="fa-solid fa-right-from-bracket"></i>
              </button>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-28">
              <div className="text-center">
                <i className="fa-solid fa-circle-notch animate-spin text-4xl" style={{ color: C.primary }}></i>
                <p className="text-sm mt-3 font-medium" style={{ color: C.faint }}>{t("common.loading")}</p>
              </div>
            </div>
          ) : (
            <>
              {/* ================= OVERVIEW ================= */}
              {activeTab === "overview" && (
                <div className="space-y-6 mf-rise">
                  <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                    <StatCard icon="fa-solid fa-coins" label={t("admin.totalRevenue")} value={`${paymentsData.summary.totalRevenue} ${t("search.birr")}`} bg="#e0e7ff" color="#4338ca" />
                    <StatCard icon="fa-solid fa-hourglass-half" label={t("admin.pendingPayments")} value={paymentsData.summary.pending} bg="#fef3c7" color="#d97706" onClick={() => switchTab("payments")} />
                    <StatCard icon="fa-solid fa-hospital" label={t("admin.totalPharmacies")} value={pharmacies.length} bg="#ccfbf1" color="#0f766e" onClick={() => switchTab("pharmacies")} />
                    <StatCard icon="fa-solid fa-pills" label={t("admin.totalMedicines")} value={medicines.length} bg="#ede9fe" color="#7c3aed" onClick={() => switchTab("medicines")} />
                    <StatCard icon="fa-solid fa-users" label={t("admin.totalUsers")} value={users.length} bg="#dbeafe" color="#2563eb" onClick={() => switchTab("users")} />
                    <StatCard icon="fa-solid fa-circle-check" label={t("admin.approvedToday")} value={paymentsData.summary.approvedToday} bg="#d1fae5" color="#059669" />
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    <div className="xl:col-span-2 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-base" style={{ color: C.dark }}>{t("admin.recentPayments")}</h3>
                        <button onClick={() => switchTab("payments")} className="text-xs font-bold px-3 py-1.5 rounded-lg transition-all hover:opacity-80" style={{ backgroundColor: C.white, color: C.primary, border: `1px solid ${C.line}` }}>
                          {t("admin.seeAll")} <i className="fa-solid fa-arrow-right ml-1"></i>
                        </button>
                      </div>
                      <TableShell>
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left border-b" style={{ borderColor: C.line }}>
                              <Th>{t("admin.order")}</Th><Th>{t("admin.customer")}</Th><Th>{t("admin.amount")}</Th><Th>{t("payment.status")}</Th><Th>{t("payment.date")}</Th>
                            </tr>
                          </thead>
                          <tbody>
                            {recentPayments.length === 0 ? <EmptyRow colSpan={5} message={t("common.noData")} />
                              : recentPayments.map(p => (
                                <tr key={p.id} className="border-b last:border-0 transition-colors hover:bg-[#f8fbfc]" style={{ borderColor: "#f3f4f6" }}>
                                  <Td className="font-mono font-semibold" style={{ color: C.primary }}>{p.reservation_code}</Td>
                                  <Td>{p.reservation?.user ? (p.reservation.user.full_name || p.reservation.user.username || p.reservation.user.email) : p.patient_phone}</Td>
                                  <Td className="font-bold">{p.amount} {t("search.birr")}</Td>
                                  <Td><PaymentStatusBadge status={p.status} /></Td>
                                  <Td>{p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}</Td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </TableShell>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-base" style={{ color: C.dark }}>{t("admin.pendingApprovals")}</h3>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ backgroundColor: "#fef3c7", color: "#d97706" }}>{pendingPharms.length}</span>
                      </div>
                      <div className="rounded-2xl border divide-y mf-card" style={{ backgroundColor: C.white, borderColor: C.line }}>
                        {pendingPharms.length === 0 ? (
                          <div className="p-8 text-center">
                            <i className="fa-solid fa-check-double text-3xl mb-2" style={{ color: "#a7f3d0" }}></i>
                            <p className="text-sm font-medium" style={{ color: C.faint }}>{t("admin.noPending")}</p>
                          </div>
                        ) : pendingPharms.slice(0, 4).map(p => (
                          <div key={p.id} className="p-4 flex items-center gap-3">
                            <Avatar name={p.name} size={42} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold truncate" style={{ color: C.dark }}>{p.name}</p>
                              <p className="text-[11px] truncate" style={{ color: C.faint }}>{p.city}{p.address ? `, ${p.address}` : ""}</p>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                              <button onClick={() => handleApprove(p.id, "APPROVED")} className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:opacity-80" title={t("admin.approve")} style={{ backgroundColor: "#d1fae5", color: "#059669" }}>
                                <i className="fa-solid fa-check text-xs"></i>
                              </button>
                              <button onClick={() => handleApprove(p.id, "REJECTED")} className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:opacity-80" title={t("admin.reject")} style={{ backgroundColor: "#fef2f2", color: "#ef4444" }}>
                                <i className="fa-solid fa-xmark text-xs"></i>
                              </button>
                            </div>
                          </div>
                        ))}
                        {pendingPharms.length > 4 && (
                          <button onClick={() => switchTab("pharmacies")} className="w-full py-2.5 text-xs font-bold transition-colors hover:opacity-80" style={{ color: C.primary }}>
                            {t("admin.seeAll")}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= PHARMACIES ================= */}
              {activeTab === "pharmacies" && (
                <div className="space-y-4 mf-rise">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <SearchInput value={search} onChange={setSearch} placeholder={`${t("common.search")} ${t("admin.pharmacies")}...`} />
                    <p className="text-xs font-semibold sm:ml-auto" style={{ color: C.faint }}>{filteredPharmacies.length} / {pharmacies.length}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredPharmacies.length === 0 ? (
                      <div className="md:col-span-2 rounded-2xl border py-14 text-center" style={{ backgroundColor: C.white, borderColor: C.line }}>
                        <i className="fa-solid fa-inbox text-3xl mb-2 block" style={{ color: "#d1d5db" }}></i>
                        <p className="text-sm font-medium" style={{ color: C.faint }}>{t("common.noData")}</p>
                      </div>
                    ) : filteredPharmacies.map(p => (
                      <div key={p.id} className="rounded-2xl border p-5 mf-card" style={{ backgroundColor: C.white, borderColor: C.line }}>
                        <div className="flex items-start gap-4">
                          <Avatar name={p.name} size={48} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h4 className="font-extrabold text-base truncate" style={{ color: C.dark }}>{p.name}</h4>
                              <StatusBadge status={p.status} />
                            </div>
                            <p className="text-sm flex items-center gap-1.5" style={{ color: C.muted }}>
                              <i className="fa-solid fa-location-dot text-xs" style={{ color: C.primary }}></i>{p.address}, {p.city}
                            </p>
                            <div className="flex items-center gap-4 mt-2 text-xs" style={{ color: C.faint }}>
                              {p.phone && <span><i className="fa-solid fa-phone mr-1.5"></i>{p.phone}</span>}
                              {p.email && <span className="truncate"><i className="fa-solid fa-envelope mr-1.5"></i>{p.email}</span>}
                            </div>
                          </div>
                        </div>
                        {p.status === "PENDING" && (
                          <div className="flex gap-2 mt-4 pt-4 border-t" style={{ borderColor: "#f3f4f6" }}>
                            <button onClick={() => handleApprove(p.id, "APPROVED")} className="flex-1 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all hover:opacity-90 flex items-center justify-center gap-2 mf-shadow-sm" style={{ backgroundColor: "#059669" }}>
                              <i className="fa-solid fa-check"></i>{t("admin.approve")}
                            </button>
                            <button onClick={() => handleApprove(p.id, "REJECTED")} className="flex-1 font-bold px-4 py-2.5 rounded-xl text-xs transition-all hover:opacity-90 flex items-center justify-center gap-2" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
                              <i className="fa-solid fa-xmark"></i>{t("admin.reject")}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ================= PAYMENTS ================= */}
              {activeTab === "payments" && (
                <div className="space-y-4 mf-rise">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <StatCard icon="fa-solid fa-hourglass-half" label={t("admin.pendingPayments")} value={paymentsData.summary.pending} bg="#fef3c7" color="#d97706" />
                    <StatCard icon="fa-solid fa-circle-check" label={t("admin.approvedToday")} value={paymentsData.summary.approvedToday} bg="#d1fae5" color="#059669" />
                    <StatCard icon="fa-solid fa-circle-xmark" label={t("admin.rejectedToday")} value={paymentsData.summary.rejectedToday} bg="#fee2e2" color="#dc2626" />
                    <StatCard icon="fa-solid fa-coins" label={t("admin.totalRevenue")} value={`${paymentsData.summary.totalRevenue} ${t("search.birr")}`} bg="#e0e7ff" color="#4338ca" />
                  </div>
                  <SearchInput value={search} onChange={setSearch} placeholder={`${t("common.search")} ${t("admin.paymentApprovals")}...`} />
                  <TableShell>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b" style={{ borderColor: C.line }}>
                          <Th>{t("admin.order")}</Th><Th>{t("admin.customer")}</Th><Th>{t("admin.pharmacy")}</Th>
                          <Th>{t("admin.amount")}</Th><Th>{t("payment.method")}</Th><Th>{t("payment.reference")}</Th>
                          <Th>{t("payment.status")}</Th><Th>{t("payment.date")}</Th><Th className="text-right pr-4">{t("common.select")}</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPayments.length === 0 ? <EmptyRow colSpan={9} message={t("common.noData")} />
                          : filteredPayments.map(p => (
                            <tr key={p.id} className="border-b last:border-0 transition-colors hover:bg-[#f8fbfc]" style={{ borderColor: "#f3f4f6" }}>
                              <Td className="font-mono font-semibold" style={{ color: C.primary }}>{p.reservation_code}</Td>
                              <Td>{p.reservation?.user ? (p.reservation.user.full_name || p.reservation.user.username || p.reservation.user.email) : p.patient_phone}</Td>
                              <Td>{p.reservation?.pharmacy?.name || "—"}</Td>
                              <Td className="font-bold">{p.amount} {t("search.birr")}</Td>
                              <Td>{t(`payment.${p.method.toLowerCase()}`)}</Td>
                              <Td className="font-mono text-xs" style={{ color: C.muted }}>{p.provider_reference || "—"}</Td>
                              <Td><PaymentStatusBadge status={p.status} /></Td>
                              <Td>{p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}</Td>
                              <Td className="text-right pr-4">
                                <div className="flex gap-1.5 justify-end">
                                  <button onClick={() => setSelectedPayment(p)} className="text-xs px-2.5 py-1.5 rounded-lg transition-all font-semibold" style={{ backgroundColor: C.mint, color: C.primary, border: "1px solid #d4edee" }}>
                                    <i className="fa-solid fa-eye mr-1"></i>{t("admin.view")}
                                  </button>
                                  {p.status === "PENDING" && (
                                    <>
                                      <button onClick={() => handleApprovePayment(p)} className="text-xs px-2.5 py-1.5 rounded-lg transition-all font-semibold" style={{ backgroundColor: "#d1fae5", color: "#065f46", border: "1px solid #a7f3d0" }}>
                                        <i className="fa-solid fa-check mr-1"></i>{t("admin.approvePayment")}
                                      </button>
                                      <button onClick={() => { setSelectedPayment(p); setShowReject(true); }} className="text-xs px-2.5 py-1.5 rounded-lg transition-all font-semibold" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
                                        <i className="fa-solid fa-xmark mr-1"></i>{t("admin.rejectPayment")}
                                      </button>
                                    </>
                                  )}
                                </div>
                              </Td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </TableShell>
                </div>
              )}

              {/* ================= MEDICINES ================= */}
              {activeTab === "medicines" && (
                <div className="space-y-4 mf-rise">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <SearchInput value={search} onChange={setSearch} placeholder={`${t("common.search")} ${t("admin.medicines")}...`} />
                    <button onClick={() => setShowAddMedicine(v => !v)} className="sm:ml-auto text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-all hover:opacity-90 flex items-center justify-center gap-2 mf-shadow" style={{ backgroundColor: C.primary }}>
                      <i className={`fa-solid ${showAddMedicine ? "fa-minus" : "fa-plus"}`}></i><span>{showAddMedicine ? t("admin.cancel") : t("admin.addMedicine")}</span>
                    </button>
                  </div>

                  {showAddMedicine && (
                    <div className="rounded-2xl border p-5 mf-card mf-rise" style={{ backgroundColor: C.white, borderColor: C.line }}>
                      <h4 className="font-extrabold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                        <span className="w-7 h-7 rounded-lg flex items-center justify-center text-xs" style={{ backgroundColor: C.mint, color: C.primary }}><i className="fa-solid fa-pills"></i></span>
                        {t("admin.addMedicine")}
                      </h4>
                      {medicineError && <p className="text-sm mb-3 rounded-xl px-3 py-2" style={{ backgroundColor: "#fef2f2", color: "#ef4444" }}>{medicineError}</p>}
                      <form onSubmit={handleAddMedicine} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <input name="name" value={medicineForm.name} onChange={e => setMedicineForm({ ...medicineForm, name: e.target.value })} required placeholder={`${t("pharmacy.name")} *`}
                            className="w-full border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B]" style={{ borderColor: C.line, color: C.ink }} />
                        </div>
                        <input name="generic_name" value={medicineForm.generic_name} onChange={e => setMedicineForm({ ...medicineForm, generic_name: e.target.value })} placeholder={t("medicine.info")}
                          className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B]" style={{ borderColor: C.line, color: C.ink }} />
                        <input name="dosage" value={medicineForm.dosage} onChange={e => setMedicineForm({ ...medicineForm, dosage: e.target.value })} placeholder={t("medicine.info")}
                          className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B]" style={{ borderColor: C.line, color: C.ink }} />
                        <input name="category" value={medicineForm.category} onChange={e => setMedicineForm({ ...medicineForm, category: e.target.value })} placeholder={t("search.filters")}
                          className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B]" style={{ borderColor: C.line, color: C.ink }} />
                        <input name="manufacturer" value={medicineForm.manufacturer} onChange={e => setMedicineForm({ ...medicineForm, manufacturer: e.target.value })} placeholder={t("pharmacy.name")}
                          className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B]" style={{ borderColor: C.line, color: C.ink }} />
                        <div className="sm:col-span-2">
                          <input name="description" value={medicineForm.description} onChange={e => setMedicineForm({ ...medicineForm, description: e.target.value })} placeholder={t("medicine.info")}
                            className="w-full border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B]" style={{ borderColor: C.line, color: C.ink }} />
                        </div>
                        <label className="flex items-center gap-2 text-sm sm:col-span-2 font-medium" style={{ color: "#374151" }}>
                          <input type="checkbox" checked={medicineForm.requires_prescription} onChange={e => setMedicineForm({ ...medicineForm, requires_prescription: e.target.checked })} className="rounded w-4 h-4" style={{ accentColor: C.primary }} />
                          {t("admin.add")}
                        </label>
                        <div className="sm:col-span-2 flex gap-2">
                          <button type="submit" className="text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all hover:opacity-90 mf-shadow-sm" style={{ backgroundColor: C.primary }}>{t("admin.add")}</button>
                          <button type="button" onClick={() => setShowAddMedicine(false)} className="font-medium px-5 py-2.5 rounded-xl text-sm border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: C.line, color: C.muted }}>{t("admin.cancel")}</button>
                        </div>
                      </form>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {filteredMedicines.length === 0 ? (
                      <div className="sm:col-span-2 lg:col-span-3 xl:col-span-4 rounded-2xl border py-14 text-center" style={{ backgroundColor: C.white, borderColor: C.line }}>
                        <i className="fa-solid fa-inbox text-3xl mb-2 block" style={{ color: "#d1d5db" }}></i>
                        <p className="text-sm font-medium" style={{ color: C.faint }}>{t("common.noData")}</p>
                      </div>
                    ) : filteredMedicines.map(m => (
                      <div key={m.id} className="rounded-2xl border p-4 mf-card" style={{ backgroundColor: C.white, borderColor: C.line }}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "linear-gradient(135deg, #EDF6F7, #D8EEF1)", color: C.primary }}>
                            <i className="fa-solid fa-pills"></i>
                          </div>
                          {m.requires_prescription && (
                            <span className="text-[10px] font-extrabold px-2 py-1 rounded-lg" style={{ backgroundColor: "#fef3c7", color: "#d97706" }}>Rx</span>
                          )}
                        </div>
                        <h4 className="font-extrabold mt-3 truncate" style={{ color: C.dark }}>{m.name}</h4>
                        <p className="text-xs mt-0.5 truncate" style={{ color: C.muted }}>{m.generic_name}{m.dosage ? ` (${m.dosage})` : ""}</p>
                        <div className="flex items-center gap-2 mt-3">
                          {m.category && (
                            <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ backgroundColor: C.mint, color: C.primary }}>{m.category}</span>
                          )}
                          {m.manufacturer && (
                            <span className="text-[10px] truncate" style={{ color: C.faint }}>{m.manufacturer}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ================= INVENTORY ================= */}
              {activeTab === "inventory" && (
                <div className="space-y-4 mf-rise">
                  <SearchInput value={search} onChange={setSearch} placeholder={`${t("common.search")} ${t("admin.inventory")}...`} />
                  <TableShell>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b" style={{ borderColor: C.line }}>
                          <Th>{t("admin.pharmacies")}</Th><Th>{t("admin.medicines")}</Th><Th>{t("medicine.price")}</Th>
                          <Th>{t("medicine.stock")}</Th><Th>{t("medicine.expiry")}</Th><Th>{t("dashboard.inStock")}</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInventory.length === 0 ? <EmptyRow colSpan={6} message={t("common.noData")} />
                          : filteredInventory.map(i => {
                            const medicineName = i.medicines?.name || i.medicine_name || i.name || "—";
                            const pharmacyName = i.pharmacies?.name || i.pharmacy_name || "—";
                            const stockQty = i.stock_quantity ?? i.quantity ?? i.stockQuantity;
                            const expiryRaw = i.expiry_date || i.expiryDate || i.expiry;
                            const expiryDisplay = expiryRaw ? new Date(expiryRaw).toLocaleDateString() : "—";
                            const low = stockQty != null && stockQty < 5;
                            return (
                              <tr key={i.id} className="border-b last:border-0 transition-colors hover:bg-[#f8fbfc]" style={{ borderColor: "#f3f4f6" }}>
                                <Td className="font-bold" style={{ color: C.dark }}>{pharmacyName}</Td>
                                <Td>{medicineName}</Td>
                                <Td className="font-bold" style={{ color: C.primary }}>{i.price} {t("search.birr")}</Td>
                                <Td>
                                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${low ? "" : ""}`}
                                    style={low ? { backgroundColor: "#fef2f2", color: "#dc2626" } : { backgroundColor: "#f0fdf4", color: "#15803d" }}>
                                    <i className={`fa-solid ${low ? "fa-triangle-exclamation" : "fa-boxes-stacked"} text-[10px]`}></i>
                                    {stockQty != null ? stockQty : "—"}
                                  </span>
                                </Td>
                                <Td>{expiryDisplay}</Td>
                                <Td>
                                  {low && (
                                    <span className="text-[10px] font-extrabold px-2 py-1 rounded-lg" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}>{t("dashboard.lowStock")}</span>
                                  )}
                                </Td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </TableShell>
                </div>
              )}

              {/* ================= RESERVATIONS ================= */}
              {activeTab === "reservations" && (
                <div className="space-y-4 mf-rise">
                  <SearchInput value={search} onChange={setSearch} placeholder={`${t("common.search")} ${t("admin.reservations")}...`} />
                  <TableShell>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b" style={{ borderColor: C.line }}>
                          <Th>ID</Th><Th>{t("admin.customer")}</Th><Th>{t("admin.pharmacies")}</Th><Th>{t("admin.medicines")}</Th>
                          <Th>{t("reserve.quantity")}</Th><Th>{t("reserve.phone")}</Th><Th>{t("reserve.prescription")}</Th>
                          <Th>{t("admin.status.pending")}</Th><Th>{t("medicine.expiry")}</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredReservations.length === 0 ? <EmptyRow colSpan={9} message={t("common.noData")} />
                          : filteredReservations.map(r => (
                            <tr key={r.id} className="border-b last:border-0 transition-colors hover:bg-[#f8fbfc]" style={{ borderColor: "#f3f4f6" }}>
                              <Td className="font-mono font-semibold" style={{ color: C.primary }}>{r.id}</Td>
                              <Td className="font-bold" style={{ color: C.dark }}>{r.users?.full_name || r.users?.username || "—"}</Td>
                              <Td>{r.pharmacies?.name}</Td>
                              <Td>{r.medicines?.name}</Td>
                              <Td><span className="inline-flex items-center justify-center min-w-7 px-1.5 py-0.5 rounded-lg text-xs font-bold" style={{ backgroundColor: C.mint, color: C.primary }}>{r.quantity}</span></Td>
                              <Td>{r.patient_phone}</Td>
                              <Td>{r.prescription_url ? <PrescriptionViewer url={r.prescription_url} size={40} showLabel={false} /> : "—"}</Td>
                              <Td><StatusBadge status={r.status} /></Td>
                              <Td>{new Date(r.created_at).toLocaleDateString()}</Td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </TableShell>
                </div>
              )}

              {/* ================= USERS ================= */}
              {activeTab === "users" && (
                <div className="space-y-4 mf-rise">
                  <SearchInput value={search} onChange={setSearch} placeholder={`${t("common.search")} ${t("admin.users")}...`} />
                  <TableShell>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b" style={{ borderColor: C.line }}>
                          <Th>{t("admin.username")}</Th><Th>{t("admin.fullName")}</Th><Th>{t("admin.customer")}</Th>
                          <Th>{t("admin.phone")}</Th><Th>{t("admin.passwordHash")}</Th><Th>{t("admin.reservations")}</Th><Th>{t("admin.joined")}</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.length === 0 ? <EmptyRow colSpan={7} message={t("common.noData")} />
                          : filteredUsers.map(u => (
                            <tr key={u.id} className="border-b last:border-0 transition-colors hover:bg-[#f8fbfc]" style={{ borderColor: "#f3f4f6" }}>
                              <Td>
                                <div className="flex items-center gap-3">
                                  <Avatar name={u.full_name || u.username || u.email} size={36} />
                                  <span className="font-bold" style={{ color: C.dark }}>{u.username || "—"}</span>
                                </div>
                              </Td>
                              <Td>{u.full_name || "—"}</Td>
                              <Td style={{ color: C.muted }}>{u.email || "—"}</Td>
                              <Td>{u.phone || "—"}</Td>
                              <Td><PasswordHash hash={u.password} /></Td>
                              <Td><span className="inline-flex items-center justify-center min-w-7 px-1.5 py-0.5 rounded-lg text-xs font-bold" style={{ backgroundColor: C.mint, color: C.primary }}>{u._count?.reservations ?? 0}</span></Td>
                              <Td>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</Td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </TableShell>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <PaymentModal payment={selectedPayment} onClose={() => setSelectedPayment(null)}
        onApprove={handleApprovePayment} onReject={() => setShowReject(true)} loading={actionLoading} />

      {showReject && selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowReject(false)}>
          <div className="rounded-2xl w-full max-w-md p-5 shadow-2xl mf-rise" onClick={e => e.stopPropagation()} style={{ backgroundColor: C.white }}>
            <div className="flex items-start gap-3 mb-4">
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: "#fef2f2", color: "#ef4444" }}>
                <i className="fa-solid fa-triangle-exclamation"></i>
              </span>
              <div>
                <h3 className="text-lg font-extrabold" style={{ color: C.dark }}>{t("admin.rejectPayment")}</h3>
                <p className="text-xs mt-0.5 font-mono" style={{ color: C.primary }}>{selectedPayment.reservation_code}</p>
              </div>
            </div>
            <label className="text-xs font-bold mb-1.5 block uppercase tracking-wide" style={{ color: C.muted }}>{t("admin.rejectionReason")}</label>
            <textarea rows={3} maxLength={500} value={rejectReason} onChange={e => setRejectReason(e.target.value)}
              placeholder={t("admin.rejectionReasonPlaceholder")}
              className="w-full border rounded-xl py-2.5 px-4 text-sm focus:outline-none focus:border-[#008E9B] resize-none"
              style={{ borderColor: C.line, color: C.ink }} />
            <p className="text-[11px] mt-1 text-right" style={{ color: C.faint }}>{rejectReason.length} / 500</p>
            <div className="flex gap-3 mt-4">
              <button onClick={handleRejectPayment} disabled={actionLoading}
                className="flex-1 text-white font-bold py-2.5 rounded-xl text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
                style={{ backgroundColor: "#dc2626" }}>
                {actionLoading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-xmark"></i>}
                {t("admin.rejectPayment")}
              </button>
              <button onClick={() => setShowReject(false)}
                className="flex-1 font-medium py-2.5 rounded-xl text-sm border transition-all hover:opacity-80"
                style={{ backgroundColor: C.white, borderColor: C.line, color: C.muted }}>
                {t("admin.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
