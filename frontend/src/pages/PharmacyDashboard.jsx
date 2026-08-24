import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import LanguageSwitcher from "../components/LanguageSwitcher";
import NotificationBell from "../components/NotificationBell";
import LocationPicker from "../components/LocationPicker";
import PrescriptionViewer from "../components/PrescriptionViewer";
import useKeepInDomain from "../hooks/useKeepInDomain";

const C = {
  primary: "#008E9B",
  primaryDark: "#006E79",
  dark: "#083F4D",
  mint: "#EDF6F7",
  white: "#FFFFFF",
  ink: "#1F2937",
  muted: "#6B7280",
  faint: "#9CA3AF",
  line: "#E5E7EB",
  success: "#059669",
  successBg: "#D1FAE5",
  warn: "#D97706",
  warnBg: "#FEF3C7",
  danger: "#DC2626",
  dangerBg: "#FEE2E2",
  info: "#6D28D9",
  infoBg: "#F5F3FF",
};

const LOW_STOCK_THRESHOLD = 5;

const ACTIVE_ORDER_STATES = ["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP"];

const PAYMENT_METHOD_KEY = {
  TELEBIRR: "telebirr",
  CBE_BIRR: "cbebirr",
  BANK_TRANSFER: "bank_transfer",
  PAY_AT_PHARMACY: "pay_at_pharmacy",
};

const STATUS_THEME = {
  PENDING: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b", icon: "fa-hourglass-half" },
  PAYMENT_PENDING: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b", icon: "fa-hourglass-half" },
  PAYMENT_REJECTED: { bg: "#fef2f2", text: "#991b1b", border: "#ef4444", icon: "fa-circle-xmark" },
  APPROVED: { bg: "#d1fae5", text: "#065f46", border: "#10b981", icon: "fa-circle-check" },
  CONFIRMED: { bg: "#d1fae5", text: "#065f46", border: "#10b981", icon: "fa-circle-check" },
  PREPARING: { bg: "#f5f3ff", text: "#6d28d9", border: "#c4b5fd", icon: "fa-box-open" },
  READY_FOR_PICKUP: { bg: "#e0e7ff", text: "#4338ca", border: "#a5b4fc", icon: "fa-bag-shopping" },
  COMPLETED: { bg: "#d1fae5", text: "#065f46", border: "#10b981", icon: "fa-circle-check" },
  REJECTED: { bg: "#fef2f2", text: "#991b1b", border: "#ef4444", icon: "fa-circle-xmark" },
  CANCELLED: { bg: "#f3f4f6", text: "#6b7280", border: "#d1d5db", icon: "fa-xmark" },
  EXPIRED: { bg: "#f3f4f6", text: "#6b7280", border: "#d1d5db", icon: "fa-clock" },
};

const STATUS_LABEL_KEY = {
  PENDING: "status.pending",
  PAYMENT_PENDING: "status.payment_pending",
  PAYMENT_REJECTED: "status.payment_rejected",
  APPROVED: "admin.status.approved",
  CONFIRMED: "status.confirmed",
  PREPARING: "status.preparing",
  READY_FOR_PICKUP: "status.ready_for_pickup",
  COMPLETED: "status.completed",
  REJECTED: "admin.status.rejected",
  CANCELLED: "status.cancelled",
  EXPIRED: "status.expired",
};

function StatusBadge({ status }) {
  const { t } = useTranslation();
  const s = STATUS_THEME[status] || { bg: "#f3f4f6", text: "#6b7280", border: "#d1d5db", icon: "fa-circle" };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-semibold"
      style={{ backgroundColor: s.bg, color: s.text, borderColor: s.border }}>
      <i className={`fa-solid ${s.icon} text-[10px]`}></i>
      {t(STATUS_LABEL_KEY[status] || status) || status}
    </span>
  );
}

function PaymentBadge({ status }) {
  const { t } = useTranslation();
  const ok = status === "PAID";
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full"
      style={ok ? { backgroundColor: "#d1fae5", color: "#065f46" } : { backgroundColor: "#fef3c7", color: "#92400e" }}>
      <i className={`fa-solid ${ok ? "fa-circle-check" : "fa-hourglass-half"}`}></i>
      {t(ok ? "payment.paid" : "payment.pending")}
    </span>
  );
}

function StatCard({ icon, label, value, bg, color, sub }) {
  return (
    <div className="rounded-2xl border p-4 flex items-start gap-3 transition-all hover:-translate-y-0.5 hover:shadow-md"
      style={{ backgroundColor: C.white, borderColor: C.line }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: bg, color }}>
        <i className={`fa-solid ${icon}`}></i>
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold leading-tight" style={{ color: C.dark }}>{value}</p>
        <p className="text-[11px] font-medium truncate" style={{ color: C.muted }}>{label}</p>
        {sub && <p className="text-[10px] truncate" style={{ color: C.faint }}>{sub}</p>}
      </div>
    </div>
  );
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="rounded-2xl border w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto shadow-xl" onClick={e => e.stopPropagation()} style={{ backgroundColor: C.white, borderColor: C.line }}>
        <div className="flex items-center justify-between p-5 border-b sticky top-0" style={{ backgroundColor: C.white, borderColor: C.line, zIndex: 1 }}>
          <h3 className="text-lg font-bold" style={{ color: C.dark }}>{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:opacity-80" style={{ backgroundColor: C.mint, color: C.muted }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function InventoryStatusPill({ stock, reserved }) {
  const { t } = useTranslation();
  const available = (stock ?? 0) - (reserved ?? 0);
  if (available <= 0) {
    return <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: C.dangerBg, color: C.danger }}>{t("dashboard.outOfStock")}</span>;
  }
  if (available <= LOW_STOCK_THRESHOLD) {
    return <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: C.warnBg, color: C.warn }}>{t("dashboard.lowStock")}</span>;
  }
  return <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: C.successBg, color: C.success }}>{t("dashboard.inStock")}</span>;
}

function FilterPill({ active, onClick, label, count, color }) {
  return (
    <button onClick={onClick}
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border transition-all"
      style={active ? { backgroundColor: color || C.primary, color: "#fff", borderColor: color || C.primary } : { backgroundColor: C.white, color: C.muted, borderColor: C.line }}>
      {label}
      {count != null && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={active ? { backgroundColor: "rgba(255,255,255,0.25)" } : { backgroundColor: "#f3f4f6", color: C.faint }}>{count}</span>}
    </button>
  );
}

const ORDER_STEPS = ["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "COMPLETED"];

const STEP_ICONS = {
  PENDING: "fa-hourglass-half",
  CONFIRMED: "fa-circle-check",
  PREPARING: "fa-box-open",
  READY_FOR_PICKUP: "fa-bag-shopping",
  COMPLETED: "fa-flag-checkered",
};

function OrderTimeline({ status }) {
  const { t } = useTranslation();
  const currentIdx = ORDER_STEPS.indexOf(status);
  return (
    <div className="flex items-center w-full">
      {ORDER_STEPS.map((step, idx) => {
        const reached = currentIdx >= idx;
        const isLast = idx === ORDER_STEPS.length - 1;
        return (
          <div key={step} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center relative">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] transition-all"
                style={reached ? { backgroundColor: C.primary, color: "#fff", boxShadow: `0 0 0 3px rgba(0,142,155,0.2)` } : { backgroundColor: "#fff", color: C.faint, border: `2px solid ${C.line}` }}>
                <i className={`fa-solid ${reached ? "fa-check" : STEP_ICONS[step]}`}></i>
              </span>
              <span className={`text-[8px] font-semibold mt-1 whitespace-nowrap ${currentIdx === idx ? "" : "hidden sm:block"}`}
                style={{ color: reached ? C.primary : C.faint }}>{t(`status.${step.toLowerCase()}`)}</span>
            </div>
            {!isLast && (
              <div className="h-0.5 flex-1 mx-1 mb-4 rounded-full" style={{ backgroundColor: currentIdx > idx ? C.primary : C.line }}></div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DailyBarChart({ data, compact }) {
  const shown = data.slice(-30);
  const max = Math.max(...shown.map(d => d.revenue), 1);
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex gap-1 min-w-[320px]">
        {shown.map(d => (
          <div key={d.key} className="flex-1 flex flex-col items-center gap-1 group" title={`${d.key}: ${d.revenue} ETB · ${d.orders} ${d.orders === 1 ? "order" : "orders"}`}>
            <div className="w-full flex items-end justify-center h-24">
              <div className="w-full rounded-t-md transition-all group-hover:opacity-80" style={{ height: `${Math.max((d.revenue / max) * 100, d.revenue > 0 ? 8 : 3)}%`, backgroundColor: d.revenue > 0 ? C.primary : "#e5e7eb" }}></div>
            </div>
            <span className="text-[9px] font-medium truncate max-w-full" style={{ color: C.faint }}>{compact ? d.label.slice(5) : d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PharmacyDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  useKeepInDomain("/pharmacy", "/pharmacy/dashboard");
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [medicines, setMedicines] = useState([]);
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [editInv, setEditInv] = useState(null);
  const [invForm, setInvForm] = useState({ medicine_id: "", quantity: "", price: "", expiry_date: "" });
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", address: "", city: "", state: "", zip_code: "", phone: "", email: "", latitude: "", longitude: "" });
  const [actionMsg, setActionMsg] = useState(null);
  const [invQuery, setInvQuery] = useState("");
  const [invFilter, setInvFilter] = useState("all");
  const [orderQuery, setOrderQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [salesData, setSalesData] = useState(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesPeriod, setSalesPeriod] = useState("30d");
  const [salesGroup, setSalesGroup] = useState("day");

  const TABS = [
    { key: "overview", icon: "fa-solid fa-house", label: t("dashboard.overview") },
    { key: "inventory", icon: "fa-solid fa-warehouse", label: t("dashboard.myInventory"), count: inventory.length },
    { key: "reservations", icon: "fa-solid fa-calendar-check", label: t("dashboard.orders"), count: reservations.length },
    { key: "sales", icon: "fa-solid fa-chart-line", label: t("dashboard.sales") },
    { key: "settings", icon: "fa-solid fa-gear", label: t("dashboard.settings") },
  ];

  const TAB_SUBTITLES = {
    overview: t("dashboard.greeting"),
    inventory: `${inventory.length} ${t("dashboard.myInventory").toLowerCase()}`,
    reservations: `${reservations.length} ${t("dashboard.orders").toLowerCase()}`,
    sales: t("dashboard.sales"),
    settings: t("dashboard.profile"),
  };

  function switchTab(key) {
    setActiveTab(key);
    setSidebarOpen(false);
    if (key === "settings") loadProfile();
    if (key === "sales" && !salesData) loadSales(salesPeriod, salesGroup);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/pharmacy/login");
  }

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  async function loadData() {
    setRefreshing(true);
    try {
      const [invRes, resvRes, medRes] = await Promise.all([
        api.get("/pharmacies/my/inventory"), api.get("/pharmacies/my/reservations"), api.get("/medicines"),
      ]);
      setInventory(invRes.data); setReservations(resvRes.data); setMedicines(medRes.data);
      setLastUpdated(new Date());
    } catch (err) { console.error(err); }
    finally { setLoading(false); setRefreshing(false); }
  }

  async function loadSales(period, group) {
    setSalesLoading(true);
    try {
      const today = new Date();
      let from = null;
      if (period === "7d") {
        from = new Date(today.getTime() - 6 * 86400000);
      } else if (period === "30d") {
        from = new Date(today.getTime() - 29 * 86400000);
      } else if (period === "month") {
        from = new Date(today.getFullYear(), today.getMonth(), 1);
      } else {
        from = new Date(2000, 0, 1);
      }
      const params = new URLSearchParams();
      params.append("from", from.toISOString().slice(0, 10));
      params.append("groupBy", group || "day");
      const res = await api.get(`/pharmacies/my/sales?${params}`);
      setSalesData(res.data);
    } catch (err) {
      showMsg(err.response?.data?.error || t("common.error"), "error");
    } finally {
      setSalesLoading(false);
    }
  }

  useEffect(() => { loadData(); loadSales("30d", "day"); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadProfile() {
    try {
      const res = await api.get("/pharmacies/my/profile");
      setProfile(res.data);
      setProfileForm({
        name: res.data.name || "", address: res.data.address || "", city: res.data.city || "",
        state: res.data.state || "", zip_code: res.data.zip_code || "", phone: res.data.phone || "",
        email: res.data.email || "", latitude: res.data.latitude?.toString() || "", longitude: res.data.longitude?.toString() || "",
      });
    } catch (err) { console.error(err); }
  }

  function downloadSalesCsv() {
    if (!salesData) return;
    const esc = (v) => {
      const s = v == null ? "" : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [];
    lines.push(`MedFinder - ${t("dashboard.sales")}`);
    lines.push(`${t("dashboard.reportRange")},${esc(new Date(salesData.range.from).toLocaleDateString())},${esc(new Date(salesData.range.to).toLocaleDateString())}`);
    lines.push("");

    lines.push(t("dashboard.revenue"), `${esc(salesData.summary.totalRevenue.toLocaleString())} ${t("search.birr")}`);
    lines.push(t("dashboard.totalOrders"), salesData.summary.totalOrders);
    lines.push(t("dashboard.unitsSold"), salesData.summary.totalUnits);
    lines.push(t("dashboard.avgOrder"), `${salesData.summary.avgOrder.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${t("search.birr")}`);
    lines.push("");

    lines.push(`${t("dashboard.dailySales")},${t("dashboard.revenue")},${t("dashboard.orders")},${t("dashboard.unitsSold")}`);
    for (const d of salesData.trend) {
      lines.push(`${esc(d.label)},${d.revenue},${d.orders},${d.units}`);
    }
    lines.push("");

    lines.push(`${t("dashboard.topMedicines")},${t("dashboard.unitsSold")},${t("dashboard.orders")},${t("dashboard.revenue")}`);
    for (const m of salesData.byMedicine) {
      lines.push(`${esc(m.name)}${m.dosage ? ` (${esc(m.dosage)})` : ""},${m.units},${m.orders},${m.revenue}`);
    }
    lines.push("");

    lines.push(`${t("dashboard.paymentMethods")},${t("dashboard.orders")},${t("dashboard.revenue")}`);
    for (const m of salesData.byMethod) {
      lines.push(`${esc(t(`payment.${PAYMENT_METHOD_KEY[m.method] || m.method.toLowerCase()}`))},${m.orders},${m.revenue}`);
    }
    lines.push("");

    lines.push(`${t("dashboard.orderList")},${t("payment.method")},${t("medicine.info")},${t("reserve.quantity")},${t("medicine.price")},${t("dashboard.revenue")}`);
    for (const o of salesData.orders) {
      const methodLabel = t(`payment.${PAYMENT_METHOD_KEY[o.payment_method] || o.payment_method.toLowerCase()}`);
      lines.push(`${esc(o.code)},${esc(new Date(o.date).toLocaleString())},${esc(methodLabel)},${esc(o.medicine)}${o.dosage ? ` (${esc(o.dosage)})` : ""},${o.quantity},${o.unit_price},${o.total}`);
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function showMsg(msg, type = "success") {
    setActionMsg({ msg, type });
    setTimeout(() => setActionMsg(null), 3000);
  }

  async function handleAddInventory(e) {
    e.preventDefault();
    try {
      await api.post("/inventory/update", {
        medicine_id: parseInt(invForm.medicine_id), quantity: parseInt(invForm.quantity),
        price: parseFloat(invForm.price), expiry_date: invForm.expiry_date || null,
      });
      showMsg(t("common.success")); setShowAddInventory(false); setEditInv(null);
      setInvForm({ medicine_id: "", quantity: "", price: "", expiry_date: "" }); loadData();
    } catch (err) { showMsg(err.response?.data?.error || t("common.error"), "error"); }
  }

  function handleEditInv(item) {
    setEditInv(item); setInvForm({ medicine_id: item.medicine_id, quantity: item.stock_quantity.toString(), price: item.price.toString(), expiry_date: item.expiry_date ? item.expiry_date.split("T")[0] : "" });
    setShowAddInventory(true);
  }

  async function handleDelete(medicine_id) {
    if (!confirm(t("common.confirm"))) return;
    try { await api.delete(`/inventory/${medicine_id}`); showMsg(t("common.success")); loadData(); }
    catch (err) { showMsg(err.response?.data?.error || t("common.error"), "error"); }
  }

  async function handleTransition(id, action) {
    try { await api.patch(`/reservations/${id}/${action}`); showMsg(t("common.success")); loadData(); }
    catch (err) { showMsg(err.response?.data?.error || t("common.error"), "error"); }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      const res = await api.put("/pharmacies/my/profile", { ...profileForm, latitude: profileForm.latitude ? parseFloat(profileForm.latitude) : null, longitude: profileForm.longitude ? parseFloat(profileForm.longitude) : null });
      showMsg(t("common.success")); setShowEditProfile(false); setProfile(res.data.data);
      const stored = localStorage.getItem("user");
      if (stored) { const u = JSON.parse(stored); u.name = res.data.data.name; localStorage.setItem("user", JSON.stringify(u)); setUser(u); }
    } catch (err) { showMsg(err.response?.data?.error || t("common.error"), "error"); }
  }

  const stats = useMemo(() => {
    const activeOrders = reservations.filter(r => ACTIVE_ORDER_STATES.includes(r.reservation_status)).length;
    const completedOrders = reservations.filter(r => r.reservation_status === "COMPLETED").length;
    const revenue = reservations.filter(r => r.reservation_status === "COMPLETED").reduce((s, r) => s + (r.total_amount || 0), 0);
    const todayOrders = reservations.filter(r => new Date(r.created_at).toDateString() === new Date().toDateString()).length;
    const lowStock = inventory.filter(i => (i.stock_quantity ?? 0) - (i.reserved_quantity ?? 0) <= LOW_STOCK_THRESHOLD).length;
    return { activeOrders, completedOrders, revenue, todayOrders, lowStock };
  }, [reservations, inventory]);

  const expiringSoon = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + 30);
    return inventory
      .filter(i => i.expiry_date && new Date(i.expiry_date) <= cutoff)
      .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
  }, [inventory]);

  const needsAttention = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + 30);
    const items = [];
    for (const i of inventory) {
      const available = (i.stock_quantity ?? 0) - (i.reserved_quantity ?? 0);
      if (available <= 0) items.push({ ...i, kind: "out" });
      else if (available <= LOW_STOCK_THRESHOLD) items.push({ ...i, kind: "low" });
      else if (i.expiry_date && new Date(i.expiry_date) <= cutoff) items.push({ ...i, kind: "exp" });
    }
    return items;
  }, [inventory]);

  const salesDelta = useMemo(() => {
    if (!salesData || !salesData.trend || salesData.trend.length < 2) return null;
    const half = Math.ceil(salesData.trend.length / 2);
    const prev = salesData.trend.slice(0, half).reduce((s, d) => s + d.revenue, 0);
    const cur = salesData.trend.slice(half).reduce((s, d) => s + d.revenue, 0);
    if (prev <= 0) return null;
    return { prev, cur, pct: ((cur - prev) / prev) * 100 };
  }, [salesData]);

  const filteredInventory = useMemo(() => {
    const q = invQuery.trim().toLowerCase();
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + 30);
    return inventory.filter(i => {
      const name = (i.medicines?.name || i.medicine_name || i.name || "").toLowerCase();
      if (q && !name.includes(q)) return false;
      const available = (i.stock_quantity ?? 0) - (i.reserved_quantity ?? 0);
      if (invFilter === "in" && available <= 0) return false;
      if (invFilter === "low" && !(available > 0 && available <= LOW_STOCK_THRESHOLD)) return false;
      if (invFilter === "out" && available > 0) return false;
      if (invFilter === "exp" && !(i.expiry_date && new Date(i.expiry_date) <= cutoff)) return false;
      return true;
    });
  }, [inventory, invQuery, invFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return reservations.filter(r => {
      if (orderFilter !== "all" && r.reservation_status !== orderFilter) return false;
      if (!q) return true;
      const med = r.medicines ? `${r.medicines.name}${r.medicines.dosage ? " " + r.medicines.dosage : ""}`.toLowerCase() : "";
      const code = (r.reservation_code || "").toLowerCase();
      const phone = (r.patient_phone || "").toLowerCase();
      const customer = r.users ? `${r.users.full_name || ""} ${r.users.username || ""}`.toLowerCase() : "";
      return med.includes(q) || code.includes(q) || phone.includes(q) || customer.includes(q);
    });
  }, [reservations, orderQuery, orderFilter]);

  const ORDER_FILTERS = [
    { key: "all", label: t("dashboard.allStatuses") },
    { key: "PENDING", label: t("status.pending") },
    { key: "CONFIRMED", label: t("status.confirmed") },
    { key: "PREPARING", label: t("status.preparing") },
    { key: "READY_FOR_PICKUP", label: t("status.ready_for_pickup") },
    { key: "COMPLETED", label: t("status.completed") },
    { key: "CANCELLED", label: t("status.cancelled") },
  ];

  const INV_FILTERS = [
    { key: "all", label: t("dashboard.allStatuses") },
    { key: "in", label: t("dashboard.inStock") },
    { key: "low", label: t("dashboard.lowStock") },
    { key: "out", label: t("dashboard.outOfStock") },
    { key: "exp", label: t("dashboard.expiringSoon"), count: expiringSoon.length },
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: C.mint, color: C.dark }}>

      {/* ---------- Sidebar (mobile overlay) ---------- */}
      <div className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-sm lg:hidden transition-opacity ${sidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`} onClick={() => setSidebarOpen(false)}></div>

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:flex`}
        style={{ background: `linear-gradient(180deg, ${C.dark} 0%, #07394A 55%, #0A5566 100%)` }}>
        <div className="flex items-center gap-3 px-5 h-20 border-b" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <img src="/logo.png" alt="MedFinder" className="w-11 h-11 rounded-xl object-cover shadow-lg" />
          <div>
            <p className="font-extrabold text-lg leading-tight text-white">MedFinder</p>
            <p className="text-[11px] font-semibold" style={{ color: "#7CE7F0" }}>{t("dashboard.panel")}</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="ml-auto w-8 h-8 rounded-lg flex items-center justify-center lg:hidden" style={{ backgroundColor: "rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <p className="px-5 pt-5 pb-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>{t("dashboard.overview")}</p>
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
                {tab.count != null && tab.count > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={active ? { backgroundColor: "rgba(255,255,255,0.25)", color: "#fff" } : { backgroundColor: C.mint, color: C.primary }}>{tab.count}</span>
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
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate" style={{ color: C.dark }}>{user?.name || TABS.find(x => x.key === activeTab)?.label || t("dashboard.overview")}</h1>
              <p className="text-xs mt-0.5 truncate" style={{ color: C.faint }}>{TAB_SUBTITLES[activeTab]}</p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <LanguageSwitcher minimal />
              <NotificationBell />
              {lastUpdated && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-[10px] font-medium px-2.5 py-1 rounded-full" style={{ backgroundColor: C.mint, color: C.muted, border: "1px solid #e5e7eb" }}>
                  <i className={`fa-solid fa-circle text-[6px] ${refreshing ? "" : "animate-pulse"}`} style={{ color: C.success }}></i>
                  {t("dashboard.lastUpdated")} {new Date(lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
              <button onClick={loadData} disabled={refreshing} title={t("dashboard.refresh")}
                className="w-9 h-9 rounded-lg flex items-center justify-center transition-all hover:opacity-80 disabled:opacity-50" style={{ backgroundColor: C.mint, color: C.muted, border: "1px solid #e5e7eb" }}>
                <i className={`fa-solid fa-rotate ${refreshing ? "animate-spin" : ""}`}></i>
              </button>
              <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l" style={{ borderColor: C.line }}>
                <Avatar name={user?.name} size={38} />
                <div className="max-w-[140px]">
                  <p className="text-sm font-bold truncate" style={{ color: C.dark }}>{user?.name || t("dashboard.profile")}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: C.primary }}>Pharmacy</p>
                </div>
              </div>
              <button onClick={logout} className="w-10 h-10 rounded-xl flex items-center justify-center transition-all hover:opacity-80 sm:hidden" style={{ backgroundColor: C.mint, color: "#ef4444" }}>
                <i className="fa-solid fa-right-from-bracket"></i>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {actionMsg && (
            <div className={`px-4 py-3 rounded-xl text-sm font-medium border flex items-center gap-2`}
              style={actionMsg.type === "error" ? { backgroundColor: C.dangerBg, color: C.danger, borderColor: "#fecaca" } : { backgroundColor: C.successBg, color: C.success, borderColor: "#a7f3d0" }}>
              <i className={`fa-solid ${actionMsg.type === "error" ? "fa-circle-exclamation" : "fa-circle-check"}`}></i>
              {actionMsg.msg}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: C.primary, color: "#fff" }}>
                <i className="fa-solid fa-circle-notch animate-spin text-xl"></i>
              </div>
              <p className="text-sm font-medium" style={{ color: C.muted }}>{t("common.loading")}</p>
            </div>
) : (
          <>
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="rounded-2xl border p-5 sm:p-6" style={{ backgroundColor: C.white, borderColor: C.line, backgroundImage: "linear-gradient(135deg, rgba(0,142,155,0.06), rgba(8,63,77,0.08))" }}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-2" style={{ color: C.primary }}>
                        <i className="fa-solid fa-sparkles"></i>{t("dashboard.greeting")}
                      </p>
                      <h2 className="text-2xl font-bold" style={{ color: C.dark }}>
                        {user?.name || t("dashboard.profile")} 👋
                      </h2>
                      <p className="text-sm mt-1" style={{ color: C.muted }}>
                        {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setActiveTab("reservations")} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold transition-all hover:opacity-90" style={{ backgroundColor: C.primary }}>
                        <i className="fa-solid fa-calendar-check"></i><span>{t("dashboard.viewOrders")}</span>
                      </button>
                      <button onClick={() => setActiveTab("sales")} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: C.line, color: C.dark }}>
                        <i className="fa-solid fa-chart-line" style={{ color: C.primary }}></i><span>{t("dashboard.sales")}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <StatCard icon="fa-cart-shopping" label={t("dashboard.statActiveOrders")} value={stats.activeOrders} bg={C.primary} color={C.primary} sub={`${stats.todayOrders} ${t("dashboard.today")}`} />
                  <StatCard icon="fa-circle-check" label={t("dashboard.statCompleted")} value={stats.completedOrders} bg={C.successBg} color={C.success} />
                  <StatCard icon="fa-triangle-exclamation" label={t("dashboard.statLowStock")} value={stats.lowStock} bg={C.warnBg} color={C.warn} sub={`${inventory.length} ${t("admin.medicines").toLowerCase()}`} />
                  <StatCard icon="fa-coins" label={t("dashboard.statRevenue")} value={`${stats.revenue.toLocaleString()} ${t("search.birr")}`} bg="#e0e7ff" color="#4338ca" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="rounded-2xl border p-5 lg:col-span-2" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-sm font-bold" style={{ color: C.dark }}>
                        <i className="fa-solid fa-chart-column mr-2" style={{ color: C.primary }}></i>{t("dashboard.revenueTrend")}
                      </h4>
                      {salesDelta && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full"
                          style={salesDelta.pct >= 0 ? { backgroundColor: C.successBg, color: C.success } : { backgroundColor: C.dangerBg, color: C.danger }}>
                          <i className={`fa-solid ${salesDelta.pct >= 0 ? "fa-arrow-trend-up" : "fa-arrow-trend-down"}`}></i>
                          {salesDelta.pct >= 0 ? "+" : ""}{salesDelta.pct.toFixed(1)}% <span className="font-medium opacity-80">({t("dashboard.vsPrev")})</span>
                        </span>
                      )}
                    </div>
                    {salesLoading ? (
                      <div className="flex items-center justify-center py-16"><i className="fa-solid fa-circle-notch animate-spin text-xl" style={{ color: C.primary }}></i></div>
                    ) : salesData && salesData.summary.totalOrders > 0 ? (
                      <DailyBarChart data={salesData.trend} compact />
                    ) : (
                      <div className="py-16 text-center">
                        <i className="fa-regular fa-chart-bar text-3xl mb-3" style={{ color: C.faint }}></i>
                        <p className="text-sm font-medium" style={{ color: C.muted }}>{t("dashboard.noSales")}</p>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <h4 className="text-sm font-bold mb-4" style={{ color: C.dark }}>
                      <i className="fa-solid fa-bell mr-2" style={{ color: C.primary }}></i>{t("dashboard.needsAttention")}
                      {needsAttention.length > 0 && <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: C.dangerBg, color: C.danger }}>{needsAttention.length}</span>}
                    </h4>
                    {needsAttention.length === 0 ? (
                      <p className="text-sm py-8 text-center" style={{ color: C.faint }}><i className="fa-regular fa-circle-check mr-2" style={{ color: C.success }}></i>{t("dashboard.allGood")}</p>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {needsAttention.slice(0, 6).map(i => {
                          const name = i.medicines?.name || i.medicine_name || i.name || "—";
                          const available = (i.stock_quantity ?? 0) - (i.reserved_quantity ?? 0);
                          const theme = i.kind === "out" ? { bg: C.dangerBg, color: C.danger, icon: "fa-box-open" } : i.kind === "low" ? { bg: C.warnBg, color: C.warn, icon: "fa-triangle-exclamation" } : { bg: "#e0e7ff", color: "#4338ca", icon: "fa-clock" };
                          const text = i.kind === "out" ? t("dashboard.outOfStock") : i.kind === "low" ? `${t("dashboard.lowStock")} · ${available} ${t("reserve.quantity").toLowerCase()}` : `${t("dashboard.expiresOn")} ${new Date(i.expiry_date).toLocaleDateString()}`;
                          return (
                            <button key={i.id} onClick={() => { setActiveTab("inventory"); setInvFilter(i.kind === "out" ? "out" : i.kind === "low" ? "low" : "exp"); }}
                              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 border transition-all hover:opacity-85 text-left" style={{ backgroundColor: C.white, borderColor: C.line }}>
                              <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: theme.bg, color: theme.color }}>
                                <i className={`fa-solid ${theme.icon}`}></i>
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-semibold truncate" style={{ color: C.dark }}>{name}</span>
                                <span className="block text-[10px] font-medium" style={{ color: C.muted }}>{text}</span>
                              </span>
                              <i className="fa-solid fa-chevron-right text-[10px]" style={{ color: C.faint }}></i>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: C.line }}>
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-bold" style={{ color: C.dark }}>
                      <i className="fa-solid fa-clock-rotate-left mr-2" style={{ color: C.primary }}></i>{t("dashboard.recentOrders")}
                    </h4>
                    <button onClick={() => setActiveTab("reservations")} className="text-xs font-semibold flex items-center gap-1 transition-all hover:opacity-80" style={{ color: C.primary }}>
                      {t("dashboard.viewAll")}<i className="fa-solid fa-arrow-right text-[10px]"></i>
                    </button>
                  </div>
                  {reservations.length === 0 ? (
                    <p className="text-sm py-8 text-center" style={{ color: C.faint }}>{t("dashboard.noRecentOrders")}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {reservations.slice(0, 6).map(r => {
                        const theme = STATUS_THEME[r.reservation_status] || STATUS_THEME.PENDING;
                        const med = r.medicines ? `${r.medicines.name}${r.medicines.dosage ? ` (${r.medicines.dosage})` : ""}` : "—";
                        return (
                          <div key={r.id} className="flex items-center gap-3 rounded-xl border px-4 py-3" style={{ backgroundColor: C.white, borderColor: C.line, borderLeft: `4px solid ${theme.border}` }}>
                            <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: C.mint, color: C.primary, border: "1px solid #d4edee" }}>
                              <i className="fa-solid fa-pills"></i>
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold truncate" style={{ color: C.dark }}>{med}</p>
                              <p className="text-[10px] font-mono" style={{ color: C.faint }}>{r.reservation_code}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold" style={{ color: C.primary }}>{r.total_amount} {t("search.birr")}</p>
                              <StatusBadge status={r.reservation_status} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "inventory" && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("dashboard.myInventory")} <span className="text-sm font-medium" style={{ color: C.faint }}>({filteredInventory.length})</span></h3>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-64">
                      <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: C.faint }}></i>
                      <input value={invQuery} onChange={e => setInvQuery(e.target.value)} placeholder={t("dashboard.searchInventory")}
                        className="w-full border rounded-xl py-2 pl-9 pr-3 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                    </div>
                    <button onClick={() => { setEditInv(null); setInvForm({ medicine_id: medicines[0]?.id?.toString() || "", quantity: "", price: "", expiry_date: "" }); setShowAddInventory(true); }}
                      className="text-white font-semibold text-xs px-3 py-2.5 rounded-xl transition-all hover:opacity-90 flex items-center gap-1.5 shrink-0" style={{ backgroundColor: C.primary }}>
                      <i className="fa-solid fa-plus"></i><span>{t("dashboard.addMedicine")}</span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 mb-4 flex-wrap">
                  {INV_FILTERS.map(f => (
                    <FilterPill key={f.key} active={invFilter === f.key} onClick={() => setInvFilter(f.key)} label={f.label} />
                  ))}
                </div>

                {filteredInventory.length === 0 ? (
                  <div className="rounded-2xl border border-dashed py-16 text-center" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <i className="fa-solid fa-box-open text-3xl mb-3" style={{ color: C.faint }}></i>
                    <p className="text-sm font-medium" style={{ color: C.muted }}>{t("dashboard.noInventory")}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border shadow-sm" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left border-b text-[11px] uppercase tracking-wider" style={{ color: C.faint, borderColor: C.line }}>
                          <th className="pb-3 pr-4 pt-3 px-4">{t("admin.medicines")}</th>
                          <th className="pb-3 pr-4 pt-3">{t("medicine.price")}</th>
                          <th className="pb-3 pr-4 pt-3">{t("medicine.stock")}</th>
                          <th className="pb-3 pr-4 pt-3">{t("medicine.expiry")}</th>
                          <th className="pb-3 pr-4 pt-3">{t("dashboard.inStock")}</th>
                          <th className="pb-3 pt-3 text-right">{t("common.select")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInventory.map(i => {
                          const medicineName = i.medicines?.name || i.medicine_name || i.name || "—";
                          const stockQty = i.stock_quantity ?? i.quantity ?? i.stockQuantity;
                          const reservedQty = i.reserved_quantity ?? 0;
                          const expiryRaw = i.expiry_date || i.expiryDate || i.expiry;
                          const expiryDisplay = expiryRaw ? new Date(expiryRaw).toLocaleDateString() : "—";
                          return (
                            <tr key={i.id} className="border-b transition-colors hover:bg-[#fafcfc]" style={{ borderColor: "#f3f4f6" }}>
                              <td className="py-3 pr-4 px-4">
                                <p className="font-semibold" style={{ color: C.dark }}>{medicineName}</p>
                                {reservedQty > 0 && <p className="text-[10px] font-medium" style={{ color: C.warn }}><i className="fa-solid fa-lock mr-1"></i>{reservedQty} {t("reserve.quantity").toLowerCase()}</p>}
                              </td>
                              <td className="py-3 pr-4 font-semibold" style={{ color: C.primary }}>{i.price} {t("search.birr")}</td>
                              <td className="py-3 pr-4">
                                <span className="font-bold" style={{ color: C.dark }}>{stockQty != null ? stockQty : "—"}</span>
                              </td>
                              <td className="py-3 pr-4" style={{ color: C.muted }}>
                                {expiryDisplay}
                                {expiryRaw && new Date(expiryRaw) <= new Date(new Date().setDate(new Date().getDate() + 30)) && (
                                  <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: C.warnBg, color: C.warn }}>
                                    <i className="fa-solid fa-clock mr-1"></i>{t("dashboard.expiringSoon")}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pr-4"><InventoryStatusPill stock={stockQty} reserved={reservedQty} /></td>
                              <td className="py-3 flex gap-2 justify-end">
                                <button onClick={() => handleEditInv(i)} className="text-xs px-2.5 py-1.5 rounded-lg transition-all font-medium" style={{ backgroundColor: C.mint, color: C.primary, border: "1px solid #d4edee" }}>
                                  <i className="fa-solid fa-pen-to-square"></i>
                                </button>
                                <button onClick={() => handleDelete(i.medicine_id)} className="text-xs px-2.5 py-1.5 rounded-lg transition-all font-medium" style={{ backgroundColor: C.dangerBg, color: C.danger, border: "1px solid #fecaca" }}>
                                  <i className="fa-solid fa-trash-can"></i>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <Modal open={showAddInventory} onClose={() => { setShowAddInventory(false); setEditInv(null); }} title={editInv ? t("dashboard.edit") : t("dashboard.addMedicine")}>
                  <form onSubmit={handleAddInventory} className="space-y-4">
                    <div>
                      <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("admin.medicines")}</label>
                      <select value={invForm.medicine_id} onChange={e => setInvForm({ ...invForm, medicine_id: e.target.value })} required
                        className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }}>
                        <option value="">{t("common.select")}</option>
                        {medicines.map(m => <option key={m.id} value={m.id}>{m.name} {m.dosage ? `(${m.dosage})` : ""}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("reserve.quantity")}</label>
                        <input type="number" min="0" value={invForm.quantity} onChange={e => setInvForm({ ...invForm, quantity: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("medicine.price")} ({t("search.birr")})</label>
                        <input type="number" step="0.01" min="0" value={invForm.price} onChange={e => setInvForm({ ...invForm, price: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("medicine.expiry")}</label>
                      <input type="date" value={invForm.expiry_date} onChange={e => setInvForm({ ...invForm, expiry_date: e.target.value })}
                        className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="submit" className="flex-1 text-white font-semibold py-2.5 rounded-xl text-sm transition-all hover:opacity-90" style={{ backgroundColor: C.primary }}>
                        {editInv ? t("dashboard.edit") : t("dashboard.addMedicine")}
                      </button>
                      <button type="button" onClick={() => { setShowAddInventory(false); setEditInv(null); }}
                        className="flex-1 font-medium py-2.5 rounded-xl text-sm border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: C.line, color: C.muted }}>
                        {t("admin.cancel")}
                      </button>
                    </div>
                  </form>
                </Modal>
              </div>
            )}

            {activeTab === "reservations" && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("dashboard.orders")} <span className="text-sm font-medium" style={{ color: C.faint }}>({filteredOrders.length})</span></h3>
                  <div className="relative sm:w-72">
                    <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: C.faint }}></i>
                    <input value={orderQuery} onChange={e => setOrderQuery(e.target.value)} placeholder={t("dashboard.searchOrders")}
                      className="w-full border rounded-xl py-2 pl-9 pr-3 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                  </div>
                </div>

                <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
                  {ORDER_FILTERS.map(f => (
                    <FilterPill key={f.key} active={orderFilter === f.key} onClick={() => setOrderFilter(f.key)} label={f.label}
                      count={f.key === "all" ? reservations.length : reservations.filter(r => r.reservation_status === f.key).length} />
                  ))}
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed py-16 text-center" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <i className="fa-solid fa-calendar-xmark text-3xl mb-3" style={{ color: C.faint }}></i>
                    <p className="text-sm font-medium" style={{ color: C.muted }}>{t("dashboard.noReservations")}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filteredOrders.map(r => {
                      const theme = STATUS_THEME[r.reservation_status] || STATUS_THEME.PENDING;
                      const payment = r.payments?.[0];
                      const med = r.medicines ? `${r.medicines.name}${r.medicines.dosage ? ` (${r.medicines.dosage})` : ""}` : "—";
                      return (
                        <div key={r.id} className="rounded-2xl border p-5 transition-all hover:shadow-md" style={{ backgroundColor: C.white, borderColor: C.line, borderLeft: `4px solid ${theme.border}` }}>
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-sm" style={{ color: C.primary }}>{r.reservation_code}</span>
                              <StatusBadge status={r.reservation_status} />
                              <PaymentBadge status={r.payment_status || payment?.status} />
                            </div>
                            <span className="text-[10px] font-medium shrink-0" style={{ color: C.faint }}>
                              <i className="fa-solid fa-calendar mr-1"></i>{new Date(r.created_at).toLocaleDateString()}
                            </span>
                          </div>

                          <div className="rounded-xl p-3 mb-3 flex items-center gap-3" style={{ backgroundColor: C.mint }}>
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: C.white, color: C.primary, border: "1px solid #d4edee" }}>
                              <i className="fa-solid fa-pills"></i>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold truncate" style={{ color: C.dark }}>{med}</p>
                              <p className="text-xs" style={{ color: C.muted }}>
                                {t("reserve.quantity")}: <span className="font-semibold" style={{ color: C.dark }}>{r.quantity}</span>
                                <span className="mx-2" style={{ color: C.faint }}>·</span>
                                {r.total_amount} {t("search.birr")}
                              </p>
                            </div>
                          </div>

                          {ORDER_STEPS.includes(r.reservation_status) && (
                            <div className="mb-3 px-2 py-3 rounded-xl border" style={{ backgroundColor: C.white, borderColor: C.line }}>
                              <OrderTimeline status={r.reservation_status} />
                            </div>
                          )}

                          <div className="text-xs space-y-1.5 mb-3">
                            <p style={{ color: C.muted }}>
                              <i className="fa-solid fa-user mr-1.5" style={{ color: C.primary }}></i>
                              <span className="font-medium" style={{ color: C.dark }}>{r.users?.full_name || r.users?.username || t("admin.customer")}</span>
                              <span className="mx-1.5" style={{ color: C.faint }}>•</span>
                              <span className="font-mono">{r.patient_phone}</span>
                            </p>
                            {r.customer_message && (
                              <p className="rounded-lg px-3 py-2" style={{ backgroundColor: "#f0f9fa", color: "#374151" }}>
                                <i className="fa-solid fa-message mr-1.5" style={{ color: C.primary }}></i>{r.customer_message}
                              </p>
                            )}
                          </div>

                          {r.prescription_url && (
                            <div className="rounded-xl px-3 py-2.5 mb-3 flex items-center gap-2" style={{ backgroundColor: "#f0f9fa", border: "1px solid #d4edee" }}>
                              <span className="text-[11px] font-bold shrink-0" style={{ color: C.primary }}>
                                <i className="fa-solid fa-file-prescription mr-1"></i>{t("reserve.prescriptionRequired")}
                              </span>
                              <PrescriptionViewer url={r.prescription_url} size={40} showLabel={false} />
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: C.line }}>
                            {r.reservation_status === "PENDING" && (
                              <>
                                <ActionBtn onClick={() => handleTransition(r.id, "confirm")} icon="fa-check" label={t("dashboard.confirm")} color={C.success} />
                                <ActionBtn onClick={() => handleTransition(r.id, "cancel")} icon="fa-xmark" label={t("dashboard.cancel")} color={C.danger} />
                              </>
                            )}
                            {r.reservation_status === "CONFIRMED" && (
                              <>
                                <ActionBtn onClick={() => handleTransition(r.id, "preparing")} icon="fa-box-open" label={t("dashboard.preparing")} color={C.info} />
                                <ActionBtn onClick={() => handleTransition(r.id, "complete")} icon="fa-check-double" label={t("dashboard.complete")} color={C.success} />
                              </>
                            )}
                            {r.reservation_status === "PREPARING" && (
                              <>
                                <ActionBtn onClick={() => handleTransition(r.id, "ready")} icon="fa-bag-shopping" label={t("dashboard.ready")} color={C.info} />
                                <ActionBtn onClick={() => handleTransition(r.id, "complete")} icon="fa-check-double" label={t("dashboard.complete")} color={C.success} />
                              </>
                            )}
                            {r.reservation_status === "READY_FOR_PICKUP" && (
                              <ActionBtn onClick={() => handleTransition(r.id, "complete")} icon="fa-check-double" label={t("dashboard.complete")} color={C.success} />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === "sales" && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("dashboard.sales")}</h3>
                  <div className="flex flex-col items-end gap-2">
                    {salesData && salesData.summary.totalOrders > 0 && (
                      <button onClick={downloadSalesCsv} className="text-white font-semibold px-4 py-2 rounded-xl text-sm transition-all hover:opacity-90 flex items-center gap-2" style={{ backgroundColor: C.primary }}>
                        <i className="fa-solid fa-download"></i><span>{t("dashboard.downloadCsv")}</span>
                      </button>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: C.faint }}>{t("dashboard.groupBy")}:</span>
                      {[
                        { key: "day", label: t("dashboard.groupDaily") },
                        { key: "week", label: t("dashboard.groupWeekly") },
                        { key: "month", label: t("dashboard.groupMonthly") },
                        { key: "year", label: t("dashboard.groupYearly") },
                      ].map(g => (
                        <FilterPill key={g.key} active={salesGroup === g.key} onClick={() => { setSalesGroup(g.key); loadSales(salesPeriod, g.key); }} label={g.label} />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { key: "7d", label: t("dashboard.period7d") },
                        { key: "30d", label: t("dashboard.period30d") },
                        { key: "month", label: t("dashboard.periodThisMonth") },
                        { key: "all", label: t("dashboard.periodAll") },
                      ].map(p => (
                        <FilterPill key={p.key} active={salesPeriod === p.key} onClick={() => { setSalesPeriod(p.key); loadSales(p.key, salesGroup); }} label={p.label} />
                      ))}
                    </div>
                  </div>
                </div>

                {salesLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <i className="fa-solid fa-circle-notch animate-spin text-2xl" style={{ color: C.primary }}></i>
                  </div>
                ) : !salesData ? (
                  <div className="rounded-2xl border border-dashed py-16 text-center" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <i className="fa-solid fa-chart-line text-3xl mb-3" style={{ color: C.faint }}></i>
                    <p className="text-sm font-medium" style={{ color: C.muted }}>{t("dashboard.noSales")}</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                      <StatCard icon="fa-coins" label={t("dashboard.revenue")} value={`${salesData.summary.totalRevenue.toLocaleString()} ${t("search.birr")}`} bg="#e0e7ff" color="#4338ca" />
                      <StatCard icon="fa-cart-shopping" label={t("dashboard.totalOrders")} value={salesData.summary.totalOrders} bg={C.primary} color={C.primary} />
                      <StatCard icon="fa-boxes-stacked" label={t("dashboard.unitsSold")} value={salesData.summary.totalUnits} bg={C.successBg} color={C.success} />
                      <StatCard icon="fa-scale-balanced" label={t("dashboard.avgOrder")} value={`${salesData.summary.avgOrder.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${t("search.birr")}`} bg={C.warnBg} color={C.warn} />
                    </div>

                    {salesData.summary.totalOrders === 0 ? (
                      <div className="rounded-2xl border border-dashed py-16 text-center" style={{ backgroundColor: C.white, borderColor: C.line }}>
                        <i className="fa-solid fa-chart-column text-3xl mb-3" style={{ color: C.faint }}></i>
                        <p className="text-sm font-medium" style={{ color: C.muted }}>{t("dashboard.noSales")}</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
                          <div className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: C.line }}>
                            <h4 className="text-sm font-bold mb-4" style={{ color: C.dark }}>
                              <i className="fa-solid fa-chart-column mr-2" style={{ color: C.primary }}></i>{t("dashboard.dailySales")}
                            </h4>
                            <DailyBarChart data={salesData.trend} compact={salesData.groupBy === "day" || salesData.groupBy === "week"} />
                          </div>
                          <div className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: C.line }}>
                            <h4 className="text-sm font-bold mb-4" style={{ color: C.dark }}>
                              <i className="fa-solid fa-pills mr-2" style={{ color: C.primary }}></i>{t("dashboard.topMedicines")}
                            </h4>
                            {salesData.byMedicine.length === 0 ? (
                              <p className="text-sm" style={{ color: C.faint }}>{t("dashboard.noSales")}</p>
                            ) : (
                              <div className="space-y-3">
                                {salesData.byMedicine.map((m, i) => {
                                  const pct = salesData.summary.totalRevenue ? Math.round((m.revenue / salesData.summary.totalRevenue) * 100) : 0;
                                  return (
                                    <div key={m.medicine_id}>
                                      <div className="flex items-center justify-between text-xs mb-1">
                                        <span className="font-semibold truncate" style={{ color: C.ink }}>
                                          <span className="mr-1.5 text-[10px] font-bold" style={{ color: C.faint }}>#{i + 1}</span>
                                          {m.name}{m.dosage ? ` (${m.dosage})` : ""}
                                        </span>
                                        <span className="font-bold shrink-0" style={{ color: C.primary }}>{m.revenue.toLocaleString()} {t("search.birr")}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: C.mint }}>
                                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: C.primary }}></div>
                                        </div>
                                        <span className="text-[10px] font-semibold w-9 text-right" style={{ color: C.faint }}>{pct}%</span>
                                      </div>
                                      <p className="text-[10px] mt-0.5" style={{ color: C.faint }}>{m.units} {t("dashboard.unitsSold")} · {m.orders} {t("dashboard.orders")}</p>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="rounded-2xl border p-5 mb-6" style={{ backgroundColor: C.white, borderColor: C.line }}>
                          <h4 className="text-sm font-bold mb-4" style={{ color: C.dark }}>
                            <i className="fa-solid fa-money-check-dollar mr-2" style={{ color: C.primary }}></i>{t("dashboard.paymentMethods")}
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {salesData.byMethod.map(m => (
                              <div key={m.method} className="flex items-center justify-between rounded-xl px-4 py-3" style={{ backgroundColor: C.mint }}>
                                <span className="text-sm font-semibold" style={{ color: C.ink }}>
                                  <i className="fa-solid fa-wallet mr-2" style={{ color: C.primary }}></i>
                                  {t(`payment.${PAYMENT_METHOD_KEY[m.method] || m.method.toLowerCase()}`)}
                                </span>
                                <div className="text-right">
                                  <p className="text-sm font-bold" style={{ color: C.dark }}>{m.revenue.toLocaleString()} {t("search.birr")}</p>
                                  <p className="text-[10px]" style={{ color: C.faint }}>{m.orders} {t("dashboard.orders")}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {activeTab === "settings" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("dashboard.profile")}</h3>
                  <div className="flex items-center gap-2">
                    <button onClick={loadProfile} className="text-xs font-medium px-3 py-1.5 rounded-lg border transition-all hover:opacity-80 flex items-center gap-1.5" style={{ backgroundColor: C.white, borderColor: C.line, color: C.muted }}>
                      <i className="fa-solid fa-rotate"></i><span>{t("dashboard.refresh")}</span>
                    </button>
                    <button onClick={() => setShowEditProfile(true)} className="text-white font-semibold px-4 py-2 rounded-xl text-sm transition-all hover:opacity-90 flex items-center gap-2" style={{ backgroundColor: C.primary }}>
                      <i className="fa-solid fa-pen-to-square"></i><span>{t("dashboard.edit")}</span>
                    </button>
                  </div>
                </div>
                {profile ? (
                  <div className="rounded-2xl border p-6" style={{ backgroundColor: C.white, borderColor: C.line }}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <InfoRow label={t("pharmacy.name")} value={profile.name} />
                      <InfoRow label={t("pharmacy.address")} value={profile.address} />
                      <InfoRow label={t("pharmacy.city")} value={profile.city} />
                      <InfoRow label={t("pharmacy.state")} value={profile.state} />
                      <InfoRow label={t("pharmacy.zipCode")} value={profile.zip_code} />
                      <InfoRow label={t("pharmacy.phone")} value={profile.phone} />
                      <InfoRow label={t("pharmacy.email")} value={profile.email} />
                      <InfoRow label={t("location.latitude")} value={profile.latitude?.toString()} />
                      <InfoRow label={t("location.longitude")} value={profile.longitude?.toString()} />
                      <InfoRow label={t("admin.status.pending")} value={profile.status} />
                    </div>
                  </div>
                ) : (
                  <p className="text-center py-10" style={{ color: C.faint }}>{t("dashboard.infoLoading")}</p>
                )}

                <Modal open={showEditProfile} onClose={() => setShowEditProfile(false)} title={t("dashboard.edit")}>
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.name")}</label>
                        <input type="text" value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.address")}</label>
                        <input type="text" value={profileForm.address} onChange={e => setProfileForm({ ...profileForm, address: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.city")}</label>
                        <input type="text" value={profileForm.city} onChange={e => setProfileForm({ ...profileForm, city: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.state")}</label>
                        <input type="text" value={profileForm.state} onChange={e => setProfileForm({ ...profileForm, state: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.zipCode")}</label>
                        <input type="text" value={profileForm.zip_code} onChange={e => setProfileForm({ ...profileForm, zip_code: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.phone")}</label>
                        <input type="tel" value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("pharmacy.email")}</label>
                        <input type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: C.line, color: C.ink, backgroundColor: C.white }} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs mb-1 block font-semibold" style={{ color: C.muted }}>{t("location.current")}</label>
                        <LocationPicker
                          latitude={profileForm.latitude ? parseFloat(profileForm.latitude) : null}
                          longitude={profileForm.longitude ? parseFloat(profileForm.longitude) : null}
                          onLocationChange={(lat, lng) => setProfileForm({ ...profileForm, latitude: lat.toString(), longitude: lng.toString() })}
                          height="250px"
                        />
                      </div>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="submit" className="flex-1 text-white font-semibold py-2.5 rounded-xl text-sm transition-all hover:opacity-90" style={{ backgroundColor: C.primary }}>
                        {t("dashboard.save")}
                      </button>
                      <button type="button" onClick={() => setShowEditProfile(false)} className="flex-1 font-medium py-2.5 rounded-xl text-sm border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: C.line, color: C.muted }}>
                        {t("admin.cancel")}
                      </button>
                    </div>
                  </form>
                </Modal>
              </div>
            )}
          </>
        )}
        </main>
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="rounded-xl p-3" style={{ backgroundColor: C.mint }}>
      <span className="text-[11px] block mb-0.5 font-medium" style={{ color: C.faint }}>{label}</span>
      <span className="text-sm font-semibold" style={{ color: C.ink }}>{value || "—"}</span>
    </div>
  );
}

function ActionBtn({ onClick, icon, label, color }) {
  return (
    <button onClick={onClick} className="text-xs px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 font-semibold hover:opacity-85"
      style={{ backgroundColor: color, color: "#fff" }}>
      <i className={`fa-solid ${icon}`}></i><span>{label}</span>
    </button>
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