import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import { validateEmail, validatePhone, validateRequired } from "../utils/validation";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

export default function PharmacyRegister() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "", address: "", city: "", state: "", zip_code: "",
    phone: "", email: "", latitude: "", longitude: ""
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const labelMap = {
    name: t("pharmacy.name"), address: t("pharmacy.address"), city: t("pharmacy.city"),
    state: t("pharmacy.state"), zip_code: t("pharmacy.zipCode")
  };

  function handleChange(e) {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    if (touched[name]) validateField(name, value);
  }

  function handleBlur(e) {
    const { name, value } = e.target;
    setTouched({ ...touched, [name]: true });
    validateField(name, value);
  }

  function validateField(name, value) {
    let err = null;
    if (["name", "address", "city", "state", "zip_code"].includes(name)) err = validateRequired(value, labelMap[name] || name);
    else if (name === "email" && value) err = validateEmail(value);
    else if (name === "phone" && value) err = validatePhone(value);
    setErrors({ ...errors, [name]: err || null });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = {};
    const required = { name: labelMap.name, address: labelMap.address, city: labelMap.city, state: labelMap.state, zip_code: labelMap.zip_code };
    for (const [key, label] of Object.entries(required)) {
      const err = validateRequired(form[key], label);
      if (err) newErrors[key] = err;
    }
    if (form.email) { const err = validateEmail(form.email); if (err) newErrors.email = err; }
    if (form.phone) { const err = validatePhone(form.phone); if (err) newErrors.phone = err; }
    setErrors(newErrors);
    setTouched(Object.fromEntries(Object.keys(required).map(k => [k, true])));
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true); setError("");
    try {
      await api.post("/pharmacies/register", form);
      setSuccess(true);
    } catch (err) {
      setError(err.response?.data?.error || t("common.error"));
    } finally { setLoading(false); }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: C.mint }}>
        <div className="max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full flex items-center justify-center text-4xl mx-auto mb-6" style={{ backgroundColor: "#d1fae5", color: "#059669" }}>
            <i className="fa-solid fa-circle-check"></i>
          </div>
          <h2 className="text-2xl font-bold mb-2" style={{ color: C.dark }}>{t("pharmacy.success")}</h2>
          <p className="text-sm mb-8" style={{ color: "#6b7280" }}>{t("pharmacy.successMsg")}</p>
          <div className="flex gap-3 justify-center">
            <Link to="/" className="border font-semibold px-6 py-3 rounded-xl transition-all hover:opacity-80 text-sm" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>
              {t("nav.backHome")}
            </Link>
            <button onClick={() => { setSuccess(false); setForm({ name: "", address: "", city: "", state: "", zip_code: "", phone: "", email: "", latitude: "", longitude: "" }); }}
              className="text-white font-semibold px-6 py-3 rounded-xl transition-all hover:opacity-90 text-sm" style={{ backgroundColor: C.primary }}>
              {t("pharmacy.registerAnother")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: C.mint }}>
      <div className="max-w-lg w-full">
        <Link to="/" className="inline-flex items-center gap-2 text-sm transition-colors mb-6 hover:opacity-80" style={{ color: "#6b7280" }}>
          <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
          <span>{t("nav.backHome")}</span>
        </Link>

        <div className="rounded-2xl border p-6 sm:p-8" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl mx-auto mb-3" style={{ backgroundColor: C.mint, color: C.primary }}>
              <i className="fa-solid fa-hospital"></i>
            </div>
            <h2 className="text-2xl font-bold" style={{ color: C.dark }}>{t("pharmacy.register")}</h2>
            <p className="text-sm mt-1" style={{ color: "#6b7280" }}>{t("pharmacy.registerSubtitle")}</p>
          </div>

          {error && (
            <p className="text-sm flex items-center gap-2 mb-4 rounded-xl p-3" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
              <i className="fa-solid fa-circle-exclamation"></i>{error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.name")}</label>
                <input name="name" value={form.name} onChange={handleChange} onBlur={handleBlur} required placeholder={t("pharmacy.namePlaceholder")}
                  className={`w-full border rounded-xl py-3 px-4 text-sm focus:outline-none`} style={{ borderColor: errors.name && touched.name ? "#ef4444" : "#e5e7eb", color: "#1f2937", backgroundColor: C.white }} />
                {errors.name && touched.name && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.name}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.address")}</label>
                <input name="address" value={form.address} onChange={handleChange} onBlur={handleBlur} required placeholder={t("pharmacy.addressPlaceholder")}
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: errors.address && touched.address ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} />
                {errors.address && touched.address && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.address}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.city")}</label>
                <input name="city" value={form.city} onChange={handleChange} onBlur={handleBlur} required placeholder={t("pharmacy.cityPlaceholder")}
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: errors.city && touched.city ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} />
                {errors.city && touched.city && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.city}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.state")}</label>
                <input name="state" value={form.state} onChange={handleChange} onBlur={handleBlur} required placeholder={t("pharmacy.statePlaceholder")}
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: errors.state && touched.state ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} />
                {errors.state && touched.state && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.state}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.zipCode")}</label>
                <input name="zip_code" value={form.zip_code} onChange={handleChange} onBlur={handleBlur} required placeholder={t("pharmacy.zipPlaceholder")}
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: errors.zip_code && touched.zip_code ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} />
                {errors.zip_code && touched.zip_code && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.zip_code}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.phone")}</label>
                <input name="phone" value={form.phone} onChange={handleChange} onBlur={handleBlur} placeholder={t("pharmacy.phonePlaceholder")}
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: errors.phone && touched.phone ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} />
                {errors.phone && touched.phone && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.phone}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("pharmacy.email")}</label>
                <input name="email" type="email" value={form.email} onChange={handleChange} onBlur={handleBlur} placeholder={t("pharmacy.emailPlaceholder")}
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: errors.email && touched.email ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} />
                {errors.email && touched.email && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{errors.email}</p>}
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("location.latitude")}</label>
                <input name="latitude" type="number" step="any" value={form.latitude} onChange={handleChange} placeholder="9.0100"
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1" style={{ color: "#374151" }}>{t("location.longitude")}</label>
                <input name="longitude" type="number" step="any" value={form.longitude} onChange={handleChange} placeholder="38.7750"
                  className="w-full border rounded-xl py-3 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
              </div>
            </div>

            <button type="submit" disabled={loading} className="w-full text-white py-3 rounded-xl font-bold text-sm transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2" style={{ backgroundColor: C.primary }}>
              {loading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-paper-plane"></i>}
              <span>{loading ? t("auth.registering") : t("auth.register")}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}