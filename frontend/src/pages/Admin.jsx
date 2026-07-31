import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import LanguageSwitcher from "../components/LanguageSwitcher";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

function StatusBadge({ status }) {
  const { t } = useTranslation();
  const styles = {
    PENDING: { bg: "#fef3c7", text: "#92400e", border: "#f59e0b" },
    APPROVED: { bg: "#d1fae5", text: "#065f46", border: "#10b981" },
    REJECTED: { bg: "#fef2f2", text: "#991b1b", border: "#ef4444" },
  };
  const labels = { PENDING: t("admin.status.pending"), APPROVED: t("admin.status.approved"), REJECTED: t("admin.status.rejected") };
  const s = styles[status] || {};
  return <span className="text-xs px-2.5 py-0.5 rounded-full border font-medium" style={{ backgroundColor: s.bg, color: s.text, borderColor: s.border }}>{labels[status] || status}</span>;
}

export default function Admin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("pharmacies");
  const [pharmacies, setPharmacies] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [medicineForm, setMedicineForm] = useState({ name: "", generic_name: "", dosage: "", category: "", manufacturer: "", description: "", requires_prescription: false });
  const [showAddMedicine, setShowAddMedicine] = useState(false);
  const [medicineError, setMedicineError] = useState("");

  const TABS = [
    { key: "pharmacies", icon: "fa-solid fa-hospital", label: t("admin.pharmacies") },
    { key: "medicines", icon: "fa-solid fa-pills", label: t("admin.medicines") },
    { key: "inventory", icon: "fa-solid fa-warehouse", label: t("admin.inventory") },
    { key: "reservations", icon: "fa-solid fa-calendar-check", label: t("admin.reservations") },
  ];

  async function loadData() {
    setLoading(true);
    try {
      const [pharmRes, medRes, invRes, resvRes] = await Promise.all([
        api.get("/admin/pharmacies"), api.get("/admin/medicines"),
        api.get("/admin/inventory"), api.get("/admin/reservations"),
      ]);
      setPharmacies(pharmRes.data); setMedicines(medRes.data);
      setInventory(invRes.data); setReservations(resvRes.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadData(); }, []);

  async function handleApprove(id, status) {
    try { await api.put(`/admin/pharmacies/${id}/status`, { status }); loadData(); }
    catch (err) { alert(err.response?.data?.error || t("common.error")); }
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

  return (
    <div className="min-h-screen" style={{ backgroundColor: C.mint }}>
      <div className="sticky top-0 z-50 border-b backdrop-blur-xl" style={{ backgroundColor: "#fffffffa", borderColor: "#e5e7eb" }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <Link to="/" className="w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:opacity-80" style={{ backgroundColor: C.mint, color: C.primary }}>
                <i className="fa-solid fa-arrow-left"></i>
              </Link>
              <span className="text-xl font-bold" style={{ color: C.dark }}>
                <span style={{ color: C.primary }}>{t("admin.panel")}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher minimal />
              <button onClick={() => { localStorage.removeItem("token"); localStorage.removeItem("user"); navigate("/admin/login"); }}
                className="text-xs font-medium px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5" style={{ backgroundColor: C.mint, color: "#6b7280", border: "1px solid #e5e7eb" }}>
                <i className="fa-solid fa-right-from-bracket" style={{ color: "#ef4444" }}></i>
                <span>{t("nav.logout")}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {TABS.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all`}
              style={activeTab === tab.key ? { backgroundColor: C.primary, color: C.white } : { backgroundColor: C.white, color: "#6b7280", border: "1px solid #e5e7eb" }}>
              <i className={tab.icon}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <i className="fa-solid fa-circle-notch animate-spin text-3xl" style={{ color: C.primary }}></i>
          </div>
        ) : (
          <>
            {activeTab === "pharmacies" && (
              <div className="space-y-3">
                <h3 className="text-lg font-bold mb-4" style={{ color: C.dark }}>{t("admin.pharmacies")} ({pharmacies.length})</h3>
                {pharmacies.length === 0 ? <p className="text-center py-10" style={{ color: "#9ca3af" }}>{t("common.noData")}</p>
                : pharmacies.map(p => (
                  <div key={p.id} className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-bold text-lg" style={{ color: C.dark }}>{p.name}</h4>
                          <StatusBadge status={p.status} />
                        </div>
                        <p className="text-sm" style={{ color: "#6b7280" }}>{p.address}, {p.city}</p>
                        <p className="text-xs mt-1" style={{ color: "#9ca3af" }}>{p.phone || "—"} | {p.email || "—"}</p>
                      </div>
                      {p.status === "PENDING" && (
                        <div className="flex gap-2 shrink-0">
                          <button onClick={() => handleApprove(p.id, "APPROVED")} className="text-white font-bold px-4 py-2 rounded-xl text-xs transition-all hover:opacity-90" style={{ backgroundColor: "#059669" }}>{t("admin.approve")}</button>
                          <button onClick={() => handleApprove(p.id, "REJECTED")} className="font-bold px-4 py-2 rounded-xl text-xs transition-all hover:opacity-90" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>{t("admin.reject")}</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "medicines" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("admin.medicines")} ({medicines.length})</h3>
                  <button onClick={() => setShowAddMedicine(true)} className="text-white font-bold px-4 py-2 rounded-xl text-sm transition-all hover:opacity-90 flex items-center gap-2" style={{ backgroundColor: C.primary }}>
                    <i className="fa-solid fa-plus"></i><span>{t("admin.addMedicine")}</span>
                  </button>
                </div>
                {showAddMedicine && (
                  <div className="rounded-2xl border p-5 mb-6" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                    <h4 className="font-bold mb-4" style={{ color: C.dark }}>{t("admin.addMedicine")}</h4>
                    {medicineError && <p className="text-sm mb-3" style={{ color: "#ef4444" }}>{medicineError}</p>}
                    <form onSubmit={handleAddMedicine} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <input name="name" value={medicineForm.name} onChange={e => setMedicineForm({ ...medicineForm, name: e.target.value })} required placeholder={t("pharmacy.name")}
                          className="w-full border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <input name="generic_name" value={medicineForm.generic_name} onChange={e => setMedicineForm({ ...medicineForm, generic_name: e.target.value })} placeholder={t("medicine.info")}
                        className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      <input name="dosage" value={medicineForm.dosage} onChange={e => setMedicineForm({ ...medicineForm, dosage: e.target.value })} placeholder={t("medicine.info")}
                        className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      <input name="category" value={medicineForm.category} onChange={e => setMedicineForm({ ...medicineForm, category: e.target.value })} placeholder={t("search.filters")}
                        className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      <input name="manufacturer" value={medicineForm.manufacturer} onChange={e => setMedicineForm({ ...medicineForm, manufacturer: e.target.value })} placeholder={t("pharmacy.name")}
                        className="border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      <div className="sm:col-span-2">
                        <input name="description" value={medicineForm.description} onChange={e => setMedicineForm({ ...medicineForm, description: e.target.value })} placeholder={t("medicine.info")}
                          className="w-full border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <label className="flex items-center gap-2 text-sm col-span-2" style={{ color: "#374151" }}>
                        <input type="checkbox" checked={medicineForm.requires_prescription} onChange={e => setMedicineForm({ ...medicineForm, requires_prescription: e.target.checked })} className="rounded" style={{ accentColor: C.primary }} />
                        {t("admin.add")}
                      </label>
                      <div className="sm:col-span-2 flex gap-2">
                        <button type="submit" className="text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-all hover:opacity-90" style={{ backgroundColor: C.primary }}>{t("admin.add")}</button>
                        <button type="button" onClick={() => setShowAddMedicine(false)} className="font-medium px-5 py-2.5 rounded-xl text-sm border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>{t("admin.cancel")}</button>
                      </div>
                    </form>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {medicines.map(m => (
                    <div key={m.id} className="rounded-2xl border p-4" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                      <h4 className="font-bold" style={{ color: C.dark }}>{m.name}</h4>
                      <p className="text-xs mt-0.5" style={{ color: "#6b7280" }}>{m.generic_name}{m.dosage ? ` (${m.dosage})` : ""}</p>
                      <div className="flex items-center gap-2 mt-2 text-xs" style={{ color: "#9ca3af" }}>
                        {m.category && <span>{m.category}</span>}
                        {m.requires_prescription && <span className="font-bold" style={{ color: "#d97706" }}>Rx</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "inventory" && (
              <div>
                <h3 className="text-lg font-bold mb-4" style={{ color: C.dark }}>{t("admin.inventory")} ({inventory.length})</h3>
                <div className="overflow-x-auto rounded-2xl border" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                  <table className="w-full text-sm">
                    <thead><tr className="text-left border-b" style={{ color: "#6b7280", borderColor: "#e5e7eb" }}>
                      <th className="pb-3 pr-4 pt-3 px-4">{t("admin.pharmacies")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("admin.medicines")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("medicine.price")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("medicine.stock")}</th>
                      <th className="pb-3 pt-3">{t("medicine.expiry")}</th>
                    </tr></thead>
                    <tbody>
                      {inventory.map(i => {
                        const medicineName = i.medicines?.name || i.medicine_name || i.name || "—";
                        const pharmacyName = i.pharmacies?.name || i.pharmacy_name || "—";
                        const stockQty = i.stock_quantity ?? i.quantity ?? i.stockQuantity;
                        const expiryRaw = i.expiry_date || i.expiryDate || i.expiry;
                        const expiryDisplay = expiryRaw ? new Date(expiryRaw).toLocaleDateString() : "—";
                        return (
                          <tr key={i.id} className="border-b" style={{ borderColor: "#f3f4f6" }}>
                            <td className="py-3 pr-4 px-4" style={{ color: C.dark }}>{pharmacyName}</td>
                            <td className="py-3 pr-4">{medicineName}</td>
                            <td className="py-3 pr-4 font-semibold" style={{ color: C.primary }}>{i.price} {t("search.birr")}</td>
                            <td className="py-3 pr-4">{stockQty != null ? stockQty : "—"}</td>
                            <td className="py-3">{expiryDisplay}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "reservations" && (
              <div>
                <h3 className="text-lg font-bold mb-4" style={{ color: C.dark }}>{t("admin.reservations")} ({reservations.length})</h3>
                <div className="overflow-x-auto rounded-2xl border" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                  <table className="w-full text-sm">
                    <thead><tr className="text-left border-b" style={{ color: "#6b7280", borderColor: "#e5e7eb" }}>
                      <th className="pb-3 pr-4 pt-3 px-4">ID</th>
                      <th className="pb-3 pr-4 pt-3">{t("admin.pharmacies")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("admin.medicines")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("reserve.quantity")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("reserve.phone")}</th>
                      <th className="pb-3 pr-4 pt-3">{t("admin.status.pending")}</th>
                      <th className="pb-3 pt-3">{t("medicine.expiry")}</th>
                    </tr></thead>
                    <tbody>
                      {reservations.map(r => (
                        <tr key={r.id} className="border-b" style={{ borderColor: "#f3f4f6" }}>
                          <td className="py-3 pr-4 px-4 font-mono font-semibold" style={{ color: C.primary }}>{r.id}</td>
                          <td className="py-3 pr-4">{r.pharmacies?.name}</td>
                          <td className="py-3 pr-4">{r.medicines?.name}</td>
                          <td className="py-3 pr-4">{r.quantity}</td>
                          <td className="py-3 pr-4">{r.patient_phone}</td>
                          <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
                          <td className="py-3">{new Date(r.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}