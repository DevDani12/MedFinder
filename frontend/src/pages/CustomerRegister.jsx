import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

const USERNAME_PATTERN = /^[A-Za-z0-9_.-]+$/;
const NATIONAL_ID_PATTERN = /^[A-Za-z0-9-]{16}$/;

export default function CustomerRegister() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { register } = useAuth();
  const [form, setForm] = useState({ username: "", password: "", confirmPassword: "", fullName: "", location: "", nationalId: "" });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const next = new URLSearchParams(location.search).get("next") || "/";

  function validateField(name, value, allValues) {
    if (name === "username") {
      const u = (value || "").trim();
      if (!u) return t("auth.usernameRequired");
      if (u.length < 3) return t("auth.usernameMin");
      if (u.length > 32) return t("auth.usernameMax");
      if (!USERNAME_PATTERN.test(u)) return t("auth.usernameFormat");
      return null;
    }
    if (name === "password") {
      if (!value) return t("auth.passwordRequired");
      if (value.length < 8) return t("auth.passwordMin");
      return null;
    }
    if (name === "confirmPassword") {
      if (!value) return t("auth.confirmPasswordRequired");
      if (value !== allValues.password) return t("auth.passwordsMismatch");
      return null;
    }
    if (name === "fullName") {
      const n = (value || "").trim();
      if (!n) return t("auth.fullNameRequired");
      if (n.length < 2) return t("auth.fullNameMin");
      if (n.length > 100) return t("auth.fullNameMax");
      return null;
    }
    if (name === "location") {
      const l = (value || "").trim();
      if (!l) return t("auth.locationRequired");
      if (l.length < 2) return t("auth.locationMin");
      if (l.length > 100) return t("auth.locationMax");
      return null;
    }
    if (name === "nationalId") {
      const id = (value || "").trim();
      if (!id) return t("auth.nationalIdRequired");
      if (id.length !== 16 || !NATIONAL_ID_PATTERN.test(id)) return t("auth.nationalIdFormat");
      return null;
    }
    return null;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    const updated = { ...form, [name]: value };
    setForm(updated);
    if (touched[name]) {
      setErrors({ ...errors, [name]: validateField(name, value, updated) });
    }
  }

  function handleBlur(e) {
    const { name } = e.target;
    setTouched({ ...touched, [name]: true });
    setErrors({ ...errors, [name]: validateField(name, form[name], form) });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {
      username: validateField("username", form.username, form),
      password: validateField("password", form.password, form),
      confirmPassword: validateField("confirmPassword", form.confirmPassword, form),
      fullName: validateField("fullName", form.fullName, form),
      location: validateField("location", form.location, form),
      nationalId: validateField("nationalId", form.nationalId, form),
    };
    setErrors(errs);
    setTouched({ username: true, password: true, confirmPassword: true, fullName: true, location: true, nationalId: true });
    if (Object.values(errs).some(Boolean)) return;

    setLoading(true);
    setError("");

    try {
      await register(form.username.trim(), form.password, {
        full_name: form.fullName.trim(),
        location: form.location.trim(),
        national_id: form.nationalId.trim(),
      });
      navigate("/login", { state: { registered: true, next }, replace: true });
    } catch (err) {
      setError(err.response?.data?.error || t("common.error"));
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
            <h2 className="text-2xl font-bold" style={{ color: C.dark }}>{t("auth.createAccount")}</h2>
            <p className="text-sm mt-1" style={{ color: "#6b7280" }}>{t("auth.registerSubtitle")}</p>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm mb-4 rounded-xl p-3" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.fullName")}</label>
              <input name="fullName" value={form.fullName} onChange={handleChange} onBlur={handleBlur} required autoComplete="name"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.fullName && touched.fullName ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.fullName && touched.fullName && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.fullName}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.location")}</label>
              <input name="location" value={form.location} onChange={handleChange} onBlur={handleBlur} required
                placeholder={t("auth.locationPlaceholder")}
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.location && touched.location ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.location && touched.location && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.location}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.nationalId")}</label>
              <input name="nationalId" value={form.nationalId} onChange={handleChange} onBlur={handleBlur} required maxLength={16}
                placeholder={t("auth.nationalIdPlaceholder")} autoComplete="off"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.nationalId && touched.nationalId ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.nationalId && touched.nationalId && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.nationalId}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.username")}</label>
              <input name="username" value={form.username} onChange={handleChange} onBlur={handleBlur} required autoComplete="username"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.username && touched.username ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.username && touched.username && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.username}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.password")}</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} onBlur={handleBlur} required autoComplete="new-password"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.password && touched.password ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.password && touched.password && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.password}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("auth.confirmPassword")}</label>
              <input name="confirmPassword" type="password" value={form.confirmPassword} onChange={handleChange} onBlur={handleBlur} required autoComplete="new-password"
                className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none transition-all"
                style={{ borderColor: errors.confirmPassword && touched.confirmPassword ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
              {errors.confirmPassword && touched.confirmPassword && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.confirmPassword}</p>}
            </div>

            <button type="submit" disabled={loading} className="w-full text-white py-3 rounded-xl font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2" style={{ backgroundColor: C.primary }}>
              {loading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-user-plus"></i>}
              <span>{loading ? t("auth.creatingAccount") : t("auth.createAccount")}</span>
            </button>
          </form>

          <p className="text-sm mt-5 text-center" style={{ color: "#6b7280" }}>
            {t("auth.haveAccount")}{" "}
            <Link to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold hover:opacity-80" style={{ color: C.primary }}>
              {t("auth.login")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
