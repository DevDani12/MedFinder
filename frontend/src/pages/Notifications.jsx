import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

const TYPE_META = {
  ORDER_CREATED: { icon: "fa-solid fa-box", bg: "#e0f2fe", color: "#0284c7" },
  NEW_ORDER: { icon: "fa-solid fa-cart-plus", bg: "#e0f2fe", color: "#0284c7" },
  ORDER_REVIEW: { icon: "fa-solid fa-clipboard-check", bg: "#fef3c7", color: "#d97706" },
  ORDER_CONFIRMED: { icon: "fa-solid fa-circle-check", bg: "#d1fae5", color: "#059669" },
  ORDER_PREPARING: { icon: "fa-solid fa-box-open", bg: "#f5f3ff", color: "#6d28d9" },
  ORDER_READY: { icon: "fa-solid fa-bag-shopping", bg: "#f5f3ff", color: "#6d28d9" },
  ORDER_COMPLETED: { icon: "fa-solid fa-check-double", bg: "#d1fae5", color: "#059669" },
  ORDER_CANCELLED: { icon: "fa-solid fa-ban", bg: "#fee2e2", color: "#dc2626" },
  ORDER_EXPIRED: { icon: "fa-solid fa-clock-rotate-left", bg: "#f3f4f6", color: "#6b7280" },
  PAYMENT_SUBMITTED: { icon: "fa-solid fa-money-check-dollar", bg: "#e0e7ff", color: "#4338ca" },
  PAYMENT_PROCESSING: { icon: "fa-solid fa-hourglass-half", bg: "#fef3c7", color: "#d97706" },
  PAYMENT_APPROVED: { icon: "fa-solid fa-circle-check", bg: "#d1fae5", color: "#059669" },
  PAYMENT_REJECTED: { icon: "fa-solid fa-circle-xmark", bg: "#fee2e2", color: "#dc2626" },
  PAYMENT_FAILED: { icon: "fa-solid fa-triangle-exclamation", bg: "#fee2e2", color: "#dc2626" },
  PAYMENT_CANCELLED: { icon: "fa-solid fa-money-bill-wave", bg: "#f3f4f6", color: "#6b7280" },
  PAYMENT_REVIEW: { icon: "fa-solid fa-money-check-dollar", bg: "#fef3c7", color: "#d97706" },
  LOW_STOCK: { icon: "fa-solid fa-warehouse", bg: "#fee2e2", color: "#dc2626" },
  PHARMACY_REGISTERED: { icon: "fa-solid fa-hospital", bg: "#d1fae5", color: "#059669" },
  CUSTOMER_REGISTERED: { icon: "fa-solid fa-user-plus", bg: "#e0f2fe", color: "#0284c7" },
  ADMIN_ALERT: { icon: "fa-solid fa-bell", bg: "#fef3c7", color: "#d97706" },
  GENERAL: { icon: "fa-solid fa-bell", bg: "#f3f4f6", color: "#6b7280" },
};

function getMeta(type) {
  return TYPE_META[type] || TYPE_META.GENERAL;
}

function relativeTime(iso, t) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return t("notifications.justNow");
  if (minutes < 60) return `${minutes} ${t("notifications.minutes")} ${t("notifications.ago")}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${t("notifications.hours")} ${t("notifications.ago")}`;
  const days = Math.floor(hours / 24);
  return `${days} ${t("notifications.days")} ${t("notifications.ago")}`;
}

function targetFor(item, role) {
  const type = item.type || "";
  if (role === "pharmacy") {
    if (type === "LOW_STOCK") return "/pharmacy/dashboard";
    return "/pharmacy/dashboard";
  }
  if (role === "admin") return "/admin";
  if (type.startsWith("ORDER_") || type.startsWith("PAYMENT_")) return "/my-reservations";
  if (type === "LOW_STOCK") return "/my-reservations";
  return "/";
}

export default function Notifications() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const role = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}").role || "CUSTOMER";
    } catch {
      return "CUSTOMER";
    }
  })();

  async function load() {
    setError("");
    try {
      const res = await api.get("/notifications?limit=100");
      setItems(res.data.notifications || []);
      setUnread(res.data.unreadCount || 0);
    } catch (err) {
      setError(err.response?.data?.error || t("common.error"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function handleOpen(item) {
    if (!item.is_read) {
      try { await api.patch(`/notifications/${item.id}/read`); } catch { /* ignore */ }
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnread((u) => Math.max(0, u - 1));
    }
    navigate(targetFor(item, role));
  }

  async function handleMarkAll() {
    try {
      await api.patch("/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnread(0);
    } catch (err) {
      setError(err.response?.data?.error || t("common.error"));
    }
  }

  return (
    <div className="min-h-screen p-4 sm:p-6" style={{ backgroundColor: C.mint, color: C.dark }}>
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm transition-colors mb-6 hover:opacity-80" style={{ color: "#6b7280" }}>
          <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
          <span>{t("nav.backHome")}</span>
        </Link>

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: C.primary }}>
              <i className="fa-solid fa-bell"></i>
            </div>
            <div>
              <h2 className="text-xl font-bold" style={{ color: C.dark }}>{t("notifications.title")}</h2>
              {unread > 0 && <p className="text-[11px] font-semibold" style={{ color: C.primary }}>{unread} {t("notifications.unread")}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={refresh} disabled={refreshing}
              className="text-xs font-medium px-3 py-2 rounded-xl border transition-all hover:opacity-80 disabled:opacity-60 flex items-center gap-1.5"
              style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>
              <i className={`fa-solid fa-rotate${refreshing ? " animate-spin" : ""}`}></i>
            </button>
            {unread > 0 && (
              <button onClick={handleMarkAll}
                className="text-xs font-medium px-3 py-2 rounded-xl border transition-all hover:opacity-80 flex items-center gap-1.5"
                style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: C.primary }}>
                <i className="fa-solid fa-check-double"></i>
                <span>{t("notifications.markAllRead")}</span>
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm mb-4 rounded-xl p-3" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <i className="fa-solid fa-circle-notch animate-spin text-3xl" style={{ color: C.primary }}></i>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
            <i className="fa-regular fa-bell text-4xl mb-3" style={{ color: "#cbd5e1" }}></i>
            <p className="font-semibold" style={{ color: "#374151" }}>{t("notifications.empty")}</p>
            <p className="text-xs mt-1" style={{ color: "#9ca3af" }}>{t("notifications.emptySub")}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const meta = getMeta(item.type);
              return (
                <button key={item.id} onClick={() => handleOpen(item)}
                  className="w-full text-left rounded-2xl border p-4 transition-all hover:shadow-md"
                  style={{ backgroundColor: C.white, borderColor: item.is_read ? "#e5e7eb" : "#b3e0e4" }}>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: meta.bg, color: meta.color }}>
                      <i className={meta.icon}></i>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold truncate" style={{ color: item.is_read ? "#374151" : C.dark }}>{item.title}</p>
                        {!item.is_read && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: C.primary, color: C.white }}>{t("notifications.new")}</span>
                        )}
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: "#6b7280" }}>{item.body}</p>
                      <p className="text-[11px] mt-1.5" style={{ color: "#9ca3af" }}>
                        <i className="fa-regular fa-clock mr-1"></i>
                        {relativeTime(item.created_at, t)}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}