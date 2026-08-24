import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import { validateEmail, validatePassword } from "../utils/validation";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

export default function AdminLogin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (touched[name]) {
      const err = name === "email" ? validateEmail(value) : validatePassword(value);
      setErrors({ ...errors, [name]: err || null });
    }
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    setTouched({ ...touched, [name]: true });
    const err = name === "email" ? validateEmail(value) : validatePassword(value);
    setErrors({ ...errors, [name]: err || null });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const emailErr = validateEmail(form.email);
    const passErr = validatePassword(form.password);
    setErrors({ email: emailErr, password: passErr });
    setTouched({ email: true, password: true });
    if (emailErr || passErr) return;

    setLoading(true);
    setError("");

    try {
      const res = await api.post("/auth/admin/login", form);
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      navigate("/admin");
    } catch (err) {
      setError(err.response?.data?.error || t("auth.invalidCredentials"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: C.mint }}>
      <div className="max-w-md w-full">
        <div className="rounded-2xl border p-6 sm:p-8" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
          <div className="text-center mb-6">
            <img src="/logo.png" alt="MedFinder" className="w-16 h-16 rounded-2xl mx-auto mb-3 object-cover shadow-sm" />
            <h2 className="text-2xl font-bold" style={{ color: C.dark }}>{t("auth.adminLogin")}</h2>
            <p className="text-sm mt-1" style={{ color: "#6b7280" }}>{t("auth.adminSubtitle")}</p>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm mb-4 rounded-xl p-3" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.email")}</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} onBlur={handleBlur} required placeholder="admin@medfinder.com"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all" style={{ borderColor: errors.email && touched.email ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.email && touched.email && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.email}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.password")}</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} onBlur={handleBlur} required placeholder="••••••••"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all" style={{ borderColor: errors.password && touched.password ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.password && touched.password && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.password}</p>}
            </div>

            <button type="submit" disabled={loading} className="w-full text-white py-3 rounded-xl font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2" style={{ backgroundColor: C.primary }}>
              {loading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-lock-open"></i>}
              <span>{loading ? t("auth.loggingIn") : t("auth.login")}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}