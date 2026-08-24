import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

export default function CustomerProfile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  function handleLogout() {
    logout();
    navigate("/");
  }

  const created = user?.created_at ? new Date(user.created_at).toLocaleDateString() : "-";

  return (
    <div className="min-h-screen p-4 sm:p-6" style={{ backgroundColor: C.mint, color: C.dark }}>
      <div className="max-w-2xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm transition-colors mb-6 hover:opacity-80" style={{ color: "#6b7280" }}>
          <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
          <span>{t("nav.backHome")}</span>
        </Link>

        <div className="rounded-2xl border overflow-hidden" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
          <div className="px-6 py-8 flex items-center gap-4" style={{ backgroundColor: C.dark }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl text-white" style={{ backgroundColor: C.primary }}>
              <i className="fa-solid fa-user"></i>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">{user?.username}</h2>
              <p className="text-sm" style={{ color: "#9fb3bd" }}>{t("profile.title")}</p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("auth.fullName")}</p>
                <p className="text-sm font-medium" style={{ color: "#1f2937" }}>{user?.full_name || "—"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("auth.username")}</p>
                <p className="text-sm font-medium" style={{ color: "#1f2937" }}>{user?.username}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("auth.location")}</p>
                <p className="text-sm font-medium" style={{ color: "#1f2937" }}>{user?.location || "—"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("auth.nationalId")}</p>
                <p className="text-sm font-medium" style={{ color: "#1f2937" }}>{user?.national_id || "—"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("profile.role")}</p>
                <p className="text-sm font-medium" style={{ color: "#1f2937" }}>{user?.role}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("profile.status")}</p>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                  style={user?.status === "ACTIVE" ? { backgroundColor: "#f0fdf4", color: "#16a34a" } : { backgroundColor: "#fef2f2", color: "#ef4444" }}>
                  <i className={`fa-solid ${user?.status === "ACTIVE" ? "fa-circle-check" : "fa-circle-xmark"}`}></i>
                  {user?.status}
                </span>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "#9ca3af" }}>{t("profile.memberSince")}</p>
                <p className="text-sm font-medium" style={{ color: "#1f2937" }}>{created}</p>
              </div>
            </div>

            <div className="border-t pt-5 flex flex-col sm:flex-row gap-3">
              <button onClick={() => navigate("/my-reservations")}
                className="flex-1 text-white py-3 rounded-xl font-bold text-sm transition-all hover:opacity-90 flex items-center justify-center gap-2" style={{ backgroundColor: C.primary }}>
                <i className="fa-solid fa-boxes-stacked"></i>
                <span>{t("nav.myReservations")}</span>
              </button>
              <button onClick={handleLogout}
                className="flex-1 py-3 rounded-xl font-bold text-sm transition-all hover:opacity-90 flex items-center justify-center gap-2"
                style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
                <i className="fa-solid fa-right-from-bracket"></i>
                <span>{t("nav.logout")}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
