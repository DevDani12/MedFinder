import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import LanguageSwitcher from "../components/LanguageSwitcher";
import LocationPicker from "../components/LocationPicker";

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

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="rounded-2xl border w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto shadow-xl" onClick={e => e.stopPropagation()} style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "#e5e7eb" }}>
          <h3 className="text-lg font-bold" style={{ color: C.dark }}>{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:opacity-80" style={{ backgroundColor: C.mint, color: "#6b7280" }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export default function PharmacyDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("inventory");
  const [inventory, setInventory] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [medicines, setMedicines] = useState([]);
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [editInv, setEditInv] = useState(null);
  const [invForm, setInvForm] = useState({ medicine_id: "", quantity: "", price: "", expiry_date: "" });
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", address: "", city: "", state: "", zip_code: "", phone: "", email: "", latitude: "", longitude: "" });
  const [actionMsg, setActionMsg] = useState(null);

  const TABS = [
    { key: "inventory", icon: "fa-solid fa-warehouse", label: t("dashboard.myInventory") },
    { key: "reservations", icon: "fa-solid fa-calendar-check", label: t("dashboard.myReservations") },
    { key: "settings", icon: "fa-solid fa-gear", label: t("dashboard.settings") },
  ];

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [invRes, resvRes, medRes] = await Promise.all([
        api.get("/pharmacies/my/inventory"), api.get("/pharmacies/my/reservations"), api.get("/medicines"),
      ]);
      setInventory(invRes.data); setReservations(resvRes.data); setMedicines(medRes.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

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

  useEffect(() => { loadData(); }, []);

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

  async function handleReservationAction(id, status) {
    try { await api.put(`/reservations/${id}/status`, { status }); showMsg(t("common.success")); loadData(); }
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
                <span style={{ color: C.primary }}>{user?.name || t("dashboard.profile")}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher minimal />
              <button onClick={() => { localStorage.removeItem("token"); localStorage.removeItem("user"); navigate("/pharmacy/login"); }}
                className="text-xs font-medium px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5" style={{ backgroundColor: C.mint, color: "#6b7280", border: "1px solid #e5e7eb" }}>
                <i className="fa-solid fa-right-from-bracket" style={{ color: "#ef4444" }}></i>
                <span>{t("nav.logout")}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {actionMsg && (
          <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium border`}
            style={actionMsg.type === "error" ? { backgroundColor: "#fef2f2", color: "#ef4444", borderColor: "#fecaca" } : { backgroundColor: "#d1fae5", color: "#065f46", borderColor: "#a7f3d0" }}>
            {actionMsg.msg}
          </div>
        )}

        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {TABS.map(tab => (
            <button key={tab.key} onClick={() => { setActiveTab(tab.key); if (tab.key === "settings") loadProfile(); }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all`}
              style={activeTab === tab.key ? { backgroundColor: C.primary, color: C.white } : { backgroundColor: C.white, color: "#6b7280", border: "1px solid #e5e7eb" }}>
              <i className={tab.icon}></i><span>{tab.label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <i className="fa-solid fa-circle-notch animate-spin text-3xl" style={{ color: C.primary }}></i>
          </div>
        ) : (
          <>
            {activeTab === "inventory" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("dashboard.myInventory")} ({inventory.length})</h3>
                  <button onClick={() => { setEditInv(null); setInvForm({ medicine_id: medicines[0]?.id?.toString() || "", quantity: "", price: "", expiry_date: "" }); setShowAddInventory(true); }}
                    className="text-white font-medium text-xs px-3 py-1.5 rounded-lg transition-all hover:opacity-90 flex items-center gap-1.5" style={{ backgroundColor: C.primary }}>
                    <i className="fa-solid fa-plus"></i><span>{t("dashboard.addMedicine")}</span>
                  </button>
                </div>
                {inventory.length === 0 ? (
                  <p className="text-center py-10" style={{ color: "#9ca3af" }}>{t("dashboard.noInventory")}</p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                    <table className="w-full text-sm">
                      <thead><tr className="text-left border-b" style={{ color: "#6b7280", borderColor: "#e5e7eb" }}>
                        <th className="pb-3 pr-4 pt-3 px-4">{t("admin.medicines")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("medicine.price")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("medicine.stock")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("medicine.expiry")}</th>
                        <th className="pb-3 pt-3">{t("common.select")}</th>
                      </tr></thead>
                      <tbody>
                        {inventory.map(i => {
                          const medicineName = i.medicines?.name || i.medicine_name || i.name || "—";
                          const stockQty = i.stock_quantity ?? i.quantity ?? i.stockQuantity;
                          const expiryRaw = i.expiry_date || i.expiryDate || i.expiry;
                          const expiryDisplay = expiryRaw ? new Date(expiryRaw).toLocaleDateString() : "—";
                          return (
                            <tr key={i.id} className="border-b" style={{ borderColor: "#f3f4f6" }}>
                              <td className="py-3 pr-4 px-4 font-medium" style={{ color: C.dark }}>{medicineName}</td>
                              <td className="py-3 pr-4 font-semibold" style={{ color: C.primary }}>{i.price} {t("search.birr")}</td>
                              <td className="py-3 pr-4">{stockQty != null ? stockQty : "—"}</td>
                              <td className="py-3 pr-4">{expiryDisplay}</td>
                              <td className="py-3 flex gap-2">
                                <button onClick={() => handleEditInv(i)} className="text-xs px-2 py-1 rounded-lg transition-all" style={{ backgroundColor: C.mint, color: C.primary, border: "1px solid #d4edee" }}>
                                  <i className="fa-solid fa-pen-to-square"></i>
                                </button>
                                <button onClick={() => handleDelete(i.medicine_id)} className="text-xs px-2 py-1 rounded-lg transition-all" style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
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
                      <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("admin.medicines")}</label>
                      <select value={invForm.medicine_id} onChange={e => setInvForm({ ...invForm, medicine_id: e.target.value })} required
                        className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }}>
                        <option value="">{t("common.select")}</option>
                        {medicines.map(m => <option key={m.id} value={m.id}>{m.name} {m.dosage ? `(${m.dosage})` : ""}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("reserve.quantity")}</label>
                        <input type="number" min="0" value={invForm.quantity} onChange={e => setInvForm({ ...invForm, quantity: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("medicine.price")} ({t("search.birr")})</label>
                        <input type="number" step="0.01" min="0" value={invForm.price} onChange={e => setInvForm({ ...invForm, price: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("medicine.expiry")}</label>
                      <input type="date" value={invForm.expiry_date} onChange={e => setInvForm({ ...invForm, expiry_date: e.target.value })}
                        className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="submit" className="flex-1 text-white font-medium py-2.5 rounded-xl text-sm transition-all hover:opacity-90" style={{ backgroundColor: C.primary }}>
                        {editInv ? t("dashboard.edit") : t("dashboard.addMedicine")}
                      </button>
                      <button type="button" onClick={() => { setShowAddInventory(false); setEditInv(null); }}
                        className="flex-1 font-medium py-2.5 rounded-xl text-sm border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>
                        {t("admin.cancel")}
                      </button>
                    </div>
                  </form>
                </Modal>
              </div>
            )}

            {activeTab === "reservations" && (
              <div>
                <h3 className="text-lg font-bold mb-4" style={{ color: C.dark }}>{t("dashboard.myReservations")} ({reservations.length})</h3>
                {reservations.length === 0 ? (
                  <p className="text-center py-10" style={{ color: "#9ca3af" }}>{t("dashboard.noReservations")}</p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
                    <table className="w-full text-sm">
                      <thead><tr className="text-left border-b" style={{ color: "#6b7280", borderColor: "#e5e7eb" }}>
                        <th className="pb-3 pr-4 pt-3 px-4">ID</th>
                        <th className="pb-3 pr-4 pt-3">{t("admin.medicines")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("reserve.quantity")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("reserve.phone")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("admin.status.pending")}</th>
                        <th className="pb-3 pr-4 pt-3">{t("medicine.expiry")}</th>
                        <th className="pb-3 pt-3">{t("common.select")}</th>
                      </tr></thead>
                      <tbody>
                        {reservations.map(r => (
                          <tr key={r.id} className="border-b" style={{ borderColor: "#f3f4f6" }}>
                            <td className="py-3 pr-4 px-4 font-mono font-semibold" style={{ color: C.primary }}>{r.id}</td>
                            <td className="py-3 pr-4">{r.medicines?.name}</td>
                            <td className="py-3 pr-4">{r.quantity}</td>
                            <td className="py-3 pr-4">{r.patient_phone}</td>
                            <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
                            <td className="py-3 pr-4">{new Date(r.created_at).toLocaleDateString()}</td>
                            <td className="py-3">
                              {r.status === "PENDING" ? (
                                <div className="flex gap-1">
                                  <button onClick={() => handleReservationAction(r.id, "APPROVED")} className="text-xs px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 font-medium"
                                    style={{ backgroundColor: "#d1fae5", color: "#065f46", border: "1px solid #a7f3d0" }}>
                                    <i className="fa-solid fa-check"></i><span>{t("admin.approve")}</span>
                                  </button>
                                  <button onClick={() => handleReservationAction(r.id, "REJECTED")} className="text-xs px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 font-medium"
                                    style={{ backgroundColor: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" }}>
                                    <i className="fa-solid fa-xmark"></i><span>{t("admin.reject")}</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs" style={{ color: "#9ca3af" }}>{t("common.success")}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "settings" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold" style={{ color: C.dark }}>{t("dashboard.profile")}</h3>
                  <button onClick={loadProfile} className="text-xs font-medium px-3 py-1.5 rounded-lg border transition-all hover:opacity-80 flex items-center gap-1.5" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>
                    <i className="fa-solid fa-rotate"></i><span>{t("dashboard.refresh")}</span>
                  </button>
                </div>
                {profile ? (
                  <div className="rounded-2xl border p-6" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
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
                    <button onClick={() => setShowEditProfile(true)} className="text-white font-medium px-4 py-2.5 rounded-xl text-sm transition-all hover:opacity-90 flex items-center gap-2" style={{ backgroundColor: C.primary }}>
                      <i className="fa-solid fa-pen-to-square"></i><span>{t("dashboard.edit")}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-center py-10" style={{ color: "#9ca3af" }}>{t("dashboard.infoLoading")}</p>
                )}

                <Modal open={showEditProfile} onClose={() => setShowEditProfile(false)} title={t("dashboard.edit")}>
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.name")}</label>
                        <input type="text" value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.address")}</label>
                        <input type="text" value={profileForm.address} onChange={e => setProfileForm({ ...profileForm, address: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.city")}</label>
                        <input type="text" value={profileForm.city} onChange={e => setProfileForm({ ...profileForm, city: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.state")}</label>
                        <input type="text" value={profileForm.state} onChange={e => setProfileForm({ ...profileForm, state: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.zipCode")}</label>
                        <input type="text" value={profileForm.zip_code} onChange={e => setProfileForm({ ...profileForm, zip_code: e.target.value })} required
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.phone")}</label>
                        <input type="tel" value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div>
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("pharmacy.email")}</label>
                        <input type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                          className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs mb-1 block" style={{ color: "#6b7280" }}>{t("location.current")}</label>
                        <LocationPicker
                          latitude={profileForm.latitude ? parseFloat(profileForm.latitude) : null}
                          longitude={profileForm.longitude ? parseFloat(profileForm.longitude) : null}
                          onLocationChange={(lat, lng) => setProfileForm({ ...profileForm, latitude: lat.toString(), longitude: lng.toString() })}
                          height="250px"
                        />
                      </div>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="submit" className="flex-1 text-white font-medium py-2.5 rounded-xl text-sm transition-all hover:opacity-90" style={{ backgroundColor: C.primary }}>
                        {t("dashboard.save")}
                      </button>
                      <button type="button" onClick={() => setShowEditProfile(false)} className="flex-1 font-medium py-2.5 rounded-xl text-sm border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>
                        {t("admin.cancel")}
                      </button>
                    </div>
                  </form>
                </Modal>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div>
      <span className="text-xs block mb-0.5" style={{ color: "#9ca3af" }}>{label}</span>
      <span className="text-sm" style={{ color: "#1f2937" }}>{value || "—"}</span>
    </div>
  );
}