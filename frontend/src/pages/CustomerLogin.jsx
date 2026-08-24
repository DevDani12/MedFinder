import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

export default function CustomerLogin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [form, setForm] = useState({ username: "", password: "" });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice] = useState(location.state?.registered ? t("auth.registeredSuccess") : "");

  const next = new URLSearchParams(location.search).get("next") || "/";

  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (touched[name]) {
      const err = !value.trim() ? t("auth.required") : null;
      setErrors({ ...errors, [name]: err });
    }
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    setTouched({ ...touched, [name]: true });
    const err = !value.trim() ? t("auth.required") : null;
    setErrors({ ...errors, [name]: err });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const usernameErr = !form.username.trim() ? t("auth.usernameRequired") : null;
    const passErr = !form.password ? t("auth.passwordRequired") : null;
    setErrors({ username: usernameErr, password: passErr });
    setTouched({ username: true, password: true });
    if (usernameErr || passErr) return;

    setLoading(true);
    setError("");

    try {
      await login(form.username.trim(), form.password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || t("auth.invalidCredentials"));
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: C.mint }}>
      <div className="max-w-md w-full">
        <Link to="/" className="inline-flex items-center gap-2 text-sm transition-colors mb-6 hover:opacity-80" style={{ color: "#6b7280" }}>
          <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
          <span>{t("nav.backHome")}</span>
        </Link>

        <div className="rounded-2xl border p-6 sm:p-8" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
          <div className="text-center mb-6">
            <img src="/logo.png" alt="MedFinder" className="w-16 h-16 rounded-2xl mx-auto mb-3 object-cover shadow-sm" />
            <h2 className="text-2xl font-bold" style={{ color: C.dark }}>{t("auth.welcomeBack")}</h2>
            <p className="text-sm mt-1" style={{ color: "#6b7280" }}>{t("auth.loginSubtitle")}</p>
          </div>

          {notice && (
            <div className="flex items-center gap-2 text-sm mb-4 rounded-xl p-3" style={{ backgroundColor: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" }}>
              <i className="fa-solid fa-circle-check"></i>
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm mb-4 rounded-xl p-3" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.username")}</label>
              <input name="username" value={form.username} onChange={handleChange} onBlur={handleBlur} required autoComplete="username"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.username && touched.username ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.username && touched.username && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.username}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.password")}</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} onBlur={handleBlur} required autoComplete="current-password"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.password && touched.password ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.password && touched.password && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.password}</p>}
            </div>

            <button type="submit" disabled={loading} className="w-full text-white py-3 rounded-xl font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2" style={{ backgroundColor: C.primary }}>
              {loading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-lock-open"></i>}
              <span>{loading ? t("auth.loggingIn") : t("auth.login")}</span>
            </button>
          </form>

          <p className="text-sm mt-5 text-center" style={{ color: "#6b7280" }}>
            {t("auth.noAccount")}{" "}
            <Link to={`/register?next=${encodeURIComponent(next)}`} className="font-semibold hover:opacity-80" style={{ color: C.primary }}>
              {t("auth.createAccount")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
