import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

const STATUS_STYLES = {
  PENDING: { bg: "#fef3c7", color: "#d97706", icon: "fa-solid fa-clock" },
  PAYMENT_PENDING: { bg: "#fef3c7", color: "#d97706", icon: "fa-solid fa-hourglass-half" },
  PAYMENT_REJECTED: { bg: "#fee2e2", color: "#dc2626", icon: "fa-solid fa-circle-xmark" },
  CONFIRMED: { bg: "#d1fae5", color: "#059669", icon: "fa-solid fa-check" },
  PREPARING: { bg: "#f5f3ff", color: "#6d28d9", icon: "fa-solid fa-box-open" },
  READY_FOR_PICKUP: { bg: "#f5f3ff", color: "#6d28d9", icon: "fa-solid fa-bag-shopping" },
  COMPLETED: { bg: "#d1fae5", color: "#059669", icon: "fa-solid fa-check-double" },
  CANCELLED: { bg: "#fee2e2", color: "#dc2626", icon: "fa-solid fa-ban" },
  EXPIRED: { bg: "#f3f4f6", color: "#6b7280", icon: "fa-solid fa-clock-rotate-left" },
};

export default function MyReservations() {
  const { t } = useTranslation();
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/reservations/my-account");
      setReservations(res.data);
    } catch (err) {
      setError(err.response?.data?.error || t("common.error"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleRetry(r) {
    if (!r.payment?.id) return;
    if (!window.confirm(t("payment.retryConfirm"))) return;
    setRetrying(true);
    try {
      await api.post(`/payments/${r.payment.id}/retry`, { phone: r.patient_phone, code: r.reservation_code });
      await load();
    } catch (err) {
      setError(err.response?.data?.error || t("common.error"));
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="min-h-screen p-4 sm:p-6" style={{ backgroundColor: C.mint, color: C.dark }}>
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm transition-colors mb-6 hover:opacity-80" style={{ color: "#6b7280" }}>
          <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
          <span>{t("nav.backHome")}</span>
        </Link>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: C.primary }}>
            <i className="fa-solid fa-boxes-stacked"></i>
          </div>
          <h2 className="text-xl font-bold" style={{ color: C.dark }}>{t("nav.myReservations")}</h2>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm mb-4 rounded-xl p-3" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
            <i className="fa-solid fa-circle-exclamation"></i>
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="text-center py-12" style={{ color: "#6b7280" }}>
            <i className="fa-solid fa-circle-notch animate-spin text-2xl" style={{ color: C.primary }}></i>
          </div>
        )}

        {!loading && !error && reservations.length === 0 && (
          <div className="rounded-2xl border p-10 text-center" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
            <img src="/logo.png" alt="MedFinder" className="w-16 h-16 rounded-2xl mx-auto mb-3 object-cover shadow-sm" />
            <p className="text-sm font-medium" style={{ color: "#6b7280" }}>{t("profile.noReservations")}</p>
            <Link to="/" className="inline-block mt-4 text-sm font-semibold hover:opacity-80" style={{ color: C.primary }}>
              {t("search.title")}
            </Link>
          </div>
        )}

        <div className="space-y-3">
          {!loading && reservations.map(r => {
            const st = STATUS_STYLES[r.reservation_status] || STATUS_STYLES.PENDING;
            return (
              <div key={r.id} className="rounded-2xl border p-4 sm:p-5" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <span className="font-mono font-bold text-sm" style={{ color: C.primary }}>{r.reservation_code}</span>
                    <p className="text-xs mt-0.5" style={{ color: "#9ca3af" }}>
                      {new Date(r.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full" style={{ backgroundColor: st.bg, color: st.color }}>
                    <i className={st.icon}></i>
                    {t(`status.${r.reservation_status.toLowerCase()}`)}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-sm mb-3">
                  <p style={{ color: "#1f2937" }}>
                    <i className="fa-solid fa-pills mr-2" style={{ color: C.primary }}></i>
                    {r.medicine ? `${r.medicine.name}${r.medicine.dosage ? ` (${r.medicine.dosage})` : ""}` : "—"}
                  </p>
                  <p style={{ color: "#1f2937" }}>
                    <i className="fa-solid fa-store mr-2" style={{ color: C.primary }}></i>
                    {r.pharmacy ? r.pharmacy.name : "—"}
                  </p>
                  <p style={{ color: "#6b7280" }}>
                    <i className="fa-solid fa-phone mr-2" style={{ color: C.primary }}></i>
                    {r.patient_phone}
                  </p>
                  <p style={{ color: "#6b7280" }}>
                    <i className="fa-solid fa-basket-shopping mr-2" style={{ color: C.primary }}></i>
                    {r.quantity} x {r.unit_price} = <b style={{ color: C.dark }}>{r.total_amount} {t("search.birr")}</b>
                  </p>
                </div>

                {r.payment?.rejection_reason && (
                  <div className="text-xs rounded-xl p-3 mb-3" style={{ backgroundColor: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}>
                    <b>{t("track.reason")}:</b> {r.payment.rejection_reason}
                  </div>
                )}

                {r.reservation_status === "PAYMENT_REJECTED" && r.payment?.id && (
                  <button onClick={() => handleRetry(r)} disabled={retrying}
                    className="text-xs font-bold px-4 py-2 rounded-xl text-white transition-all hover:opacity-90 disabled:opacity-60 flex items-center gap-2"
                    style={{ backgroundColor: C.primary }}>
                    {retrying ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-rotate"></i>}
                    {t("track.retry")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
