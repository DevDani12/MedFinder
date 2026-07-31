import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import SearchResults from "../components/SearchResults";
import MapView from "../components/MapView";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { validatePhone } from "../utils/validation";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

const categories = [
  { icon: "fa-solid fa-tablets", name: "Pain Relief", count: "124" },
  { icon: "fa-solid fa-capsules", name: "Antibiotics", count: "86" },
  { icon: "fa-solid fa-syringe", name: "Diabetes", count: "53" },
  { icon: "fa-solid fa-heart-pulse", name: "Heart Health", count: "67" },
  { icon: "fa-solid fa-lungs", name: "Respiratory", count: "42" },
  { icon: "fa-solid fa-brain", name: "Neurology", count: "38" },
];

const featuredMeds = [
  {
    name: "Paracetamol", generic: "Acetaminophen", dosage: "500mg", price: "35", tag: "Best Seller", rx: false,
    indication: "Relieves mild-to-moderate pain (headache, toothache, muscle pain) and reduces fever.",
    dosageInfo: "Adults: 1-2 tablets every 4-6 hours as needed. Never exceed 8 tablets (4,000 mg) in 24 hours.",
    precautions: "Overdosing causes severe liver damage. Avoid taking with other flu/cold meds that also contain paracetamol.",
  },
  {
    name: "Amoxil", generic: "Amoxicillin", dosage: "500mg", price: "55", tag: "Prescription", rx: true,
    indication: "Treats bacterial infections including respiratory tract infections, ear infections, urinary tract infections, and skin infections.",
    dosageInfo: "Adults: 250-500 mg every 8 hours or 500-875 mg every 12 hours. Complete the full course even if symptoms improve.",
    precautions: "May cause allergic reactions in penicillin-allergic patients. Common side effects: diarrhea, nausea, skin rash. Use with caution if you have kidney disease.",
  },
  {
    name: "Insulin Glargine", generic: "Insulin", dosage: "100 U/mL", price: "420", tag: "Prescription", rx: true,
    indication: "Long-acting insulin for managing type 1 and type 2 diabetes to control blood sugar levels.",
    dosageInfo: "Inject subcutaneously once daily at the same time each day. Dosage is individualized based on blood glucose monitoring and metabolic needs.",
    precautions: "Do not mix with other insulins. Monitor blood sugar regularly. May cause hypoglycemia (low blood sugar). Adjust dose during illness or changes in activity.",
  },
  {
    name: "Omeprazole", generic: "PPI", dosage: "20mg", price: "28", tag: "Popular", rx: false,
    indication: "Treats GERD, gastric ulcers, duodenal ulcers, and other conditions caused by excess stomach acid.",
    dosageInfo: "Adults: 20 mg once daily before a meal (usually breakfast). Swallow capsule whole. Typical course: 2-8 weeks depending on condition.",
    precautions: "Long-term use may increase risk of vitamin B12 deficiency, bone fractures, and kidney issues. Consult your doctor before use with other medications.",
  },
];

function NavTabs({ active, onTabChange, resultCount, hasSelection }) {
  const { t } = useTranslation();
  const tabs = [
    { key: "HOME", icon: "fa-solid fa-house", label: t("nav.home"), enabled: true },
    { key: "RESULTS", icon: "fa-solid fa-pills", label: t("nav.results"), enabled: resultCount > 0 },
    { key: "DETAIL", icon: "fa-solid fa-circle-info", label: t("nav.detail"), enabled: hasSelection },
  ];
  return (
    <div className="flex items-center gap-1 p-0.5 rounded-xl" style={{ backgroundColor: "#f0f9fa" }}>
      {tabs.map(tab => (
        <button key={tab.key} disabled={!tab.enabled} onClick={() => onTabChange(tab.key)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            !tab.enabled ? "opacity-40 cursor-not-allowed"
            : active === tab.key ? "text-white shadow-sm" : "hover:opacity-80"
          }`}
          style={!tab.enabled ? {} : active === tab.key ? { backgroundColor: C.primary, color: C.white } : { color: "#6b7280" }}>
          <i className={tab.icon}></i>
          <span className="hidden sm:inline">{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

function TopNav({ activeScreen, setActiveScreen, searchResults, selectedItem }) {
  const { t } = useTranslation();
  return (
    <nav className="sticky top-0 z-50 border-b backdrop-blur-xl" style={{ backgroundColor: "#fffffffa", borderColor: "#e5e7eb" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: C.primary }}>
              <i className="fa-solid fa-heart-pulse"></i>
            </div>
            <span className="text-lg font-bold" style={{ color: C.dark }}>
              <span style={{ color: C.primary }}>Med</span>Finder
            </span>
          </div>
          <NavTabs active={activeScreen} onTabChange={setActiveScreen} resultCount={searchResults.length} hasSelection={!!selectedItem} />
          <div className="flex items-center gap-2">
            <LanguageSwitcher minimal />
          </div>
        </div>
      </div>
    </nav>
  );
}

function Screen({ children, className = "" }) {
  return <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 ${className}`}>{children}</div>;
}

function BackBtn({ onClick, label }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-2 text-sm mb-5 transition-colors hover:opacity-80 group" style={{ color: "#6b7280" }}>
      <i className="fa-solid fa-arrow-left group-hover:-translate-x-1 transition-transform" style={{ color: C.primary }}></i>
      <span>{label}</span>
    </button>
  );
}

function HomeView({ searchQuery, setSearchQuery, error, isSearching, handleSearch, userLat, userLon, locationName, getLocation, locationStatus, showManualInput, setShowManualInput, manualLat, setManualLat, manualLon, setManualLon, applyManualLocation, onMedClick, setUserLat, setUserLon, setLocationName, setLocationStatus }) {
  const { t } = useTranslation();
  return (
    <>
      {/* Hero */}
      <section style={{ backgroundColor: C.mint }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-4" style={{ backgroundColor: "#d4edee", color: C.primary }}>
                <i className="fa-solid fa-truck-fast"></i>
                <span>{t("app.tagline")}</span>
              </div>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold leading-tight mb-3" style={{ color: C.dark }}>
                {t("search.title")}<br />
                <span style={{ color: C.primary }}>{t("search.subtitle")}</span>
              </h1>
              <p className="text-sm mb-5" style={{ color: "#6b7280" }}>{t("search.enterName")}</p>

              <form onSubmit={handleSearch} className="bg-white rounded-2xl shadow-lg shadow-black/5 p-1.5 flex items-center max-w-xl border" style={{ borderColor: "#e5e7eb" }}>
                <div className="flex-1 flex items-center gap-2.5 px-3">
                  <i className="fa-solid fa-magnifying-glass" style={{ color: C.primary }}></i>
                  <input type="text" placeholder={t("search.placeholder")} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full py-2 text-sm focus:outline-none" style={{ color: "#1f2937" }} />
                </div>
                <button type="submit" disabled={isSearching} className="text-white font-semibold px-5 py-2.5 rounded-xl text-xs transition-all hover:opacity-90 disabled:opacity-60" style={{ backgroundColor: C.primary }}>
                  {isSearching ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-search mr-1.5"></i>}
                  <span className="hidden sm:inline">{isSearching ? t("search.searching") : t("search.button")}</span>
                </button>
              </form>

              {/* Quick meds */}
              <div className="flex flex-wrap gap-2 mt-4">
                {["Panadol", "Amoxil", "Insulin", "Lipitor"].map(name => (
                  <button key={name} onClick={() => setSearchQuery(name)}
                    className="text-xs px-3 py-1.5 rounded-full border transition-all hover:opacity-80" style={{ color: C.primary, borderColor: C.primary, backgroundColor: "#f0f9fa" }}>
                    + {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden md:flex justify-center">
              <div className="relative">
                <div className="w-60 h-60 rounded-full flex items-center justify-center" style={{ backgroundColor: "#d4edee" }}>
                  <i className="fa-solid fa-kit-medical text-7xl" style={{ color: C.primary }}></i>
                </div>
                <div className="absolute -top-3 -right-3 bg-white rounded-2xl shadow-lg p-3 border" style={{ borderColor: "#e5e7eb" }}>
                  <div className="flex items-center gap-1.5 text-xs">
                    <i className="fa-solid fa-star text-yellow-400"></i>
                    <span className="font-bold" style={{ color: C.dark }}>4.8</span>
                    <span style={{ color: "#9ca3af" }}>Rating</span>
                  </div>
                </div>
                <div className="absolute -bottom-2 -left-5 bg-white rounded-2xl shadow-lg p-2.5 border" style={{ borderColor: "#e5e7eb" }}>
                  <div className="flex items-center gap-1.5 text-xs"><i className="fa-solid fa-truck" style={{ color: C.primary }}></i><span className="font-semibold" style={{ color: C.dark }}>{t("medicine.inStock")}</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Location + Categories */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-5">
        <div className="rounded-2xl border p-4 bg-white shadow-sm mb-8" style={{ borderColor: "#e5e7eb" }}>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm" style={{ backgroundColor: C.mint, color: C.primary }}>
              <i className="fa-solid fa-map-pin"></i>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold" style={{ color: C.dark }}>{t("location.current")}</p>
              {userLat && userLon ? (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] font-mono font-medium" style={{ color: C.primary }}>
                    {t("location.latitude")}: {userLat.toFixed(4)}
                  </span>
                  <span className="text-[10px]" style={{ color: "#9ca3af" }}>|</span>
                  <span className="text-[11px] font-mono font-medium" style={{ color: C.primary }}>
                    {t("location.longitude")}: {userLon.toFixed(4)}
                  </span>
                </div>
              ) : (
                <p className="text-xs truncate" style={{ color: "#6b7280" }}>{locationName}</p>
              )}
            </div>
            <button onClick={getLocation} disabled={locationStatus === "loading"}
              className="text-xs font-medium px-3 py-1.5 rounded-lg transition-all disabled:opacity-60" style={{ backgroundColor: C.mint, color: C.primary }}>
              <i className={`fa-solid ${locationStatus === "loading" ? "fa-circle-notch animate-spin" : "fa-location-dot"} mr-1`}></i>
              {locationStatus === "loading" ? t("location.loading") : locationStatus === "error" ? t("location.retry") : t("location.getLocation")}
            </button>
          </div>
          {locationStatus === "error" && !showManualInput && (
            <div className="flex gap-2 mt-1">
              <button onClick={() => { setUserLat(9.03); setUserLon(38.74); setLocationName("Addis Ababa (Default)"); setLocationStatus("success"); }} className="text-xs underline" style={{ color: C.primary }}>{t("location.useDefault")}</button>
              <button onClick={() => setShowManualInput(true)} className="text-xs underline" style={{ color: C.primary }}>{t("location.manual")}</button>
            </div>
          )}
          {showManualInput && (
            <div className="border-t pt-2 mt-2 space-y-2" style={{ borderColor: "#e5e7eb" }}>
              <div className="flex gap-2">
                <input type="number" step="any" placeholder={t("location.latitude")} value={manualLat} onChange={e => setManualLat(e.target.value)} className="w-1/2 border rounded-lg py-1.5 px-3 text-xs focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
                <input type="number" step="any" placeholder={t("location.longitude")} value={manualLon} onChange={e => setManualLon(e.target.value)} className="w-1/2 border rounded-lg py-1.5 px-3 text-xs focus:outline-none" style={{ borderColor: "#e5e7eb", color: "#1f2937" }} />
              </div>
              <button onClick={applyManualLocation} className="text-xs font-medium px-3 py-1 rounded-lg" style={{ backgroundColor: C.primary, color: C.white }}>{t("location.apply")}</button>
            </div>
          )}
        </div>

        {/* Categories */}
        <h2 className="text-lg font-bold mb-4" style={{ color: C.dark }}>{t("search.quickMeds")}</h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-8">
          {categories.map((cat, i) => (
            <button key={i} className="rounded-xl p-3 text-center border transition-all hover:shadow-sm hover:-translate-y-0.5" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
              <div className="w-9 h-9 rounded-lg flex items-center justify-center mx-auto mb-1.5" style={{ backgroundColor: C.mint, color: C.primary }}>
                <i className={`${cat.icon} text-sm`}></i>
              </div>
              <h4 className="text-[11px] font-bold" style={{ color: C.dark }}>{cat.name}</h4>
              <p className="text-[10px]" style={{ color: "#9ca3af" }}>{cat.count} items</p>
            </button>
          ))}
        </div>

        {/* Featured */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold" style={{ color: C.dark }}>{t("medicine.info")}</h2>
          <a href="#" className="text-xs font-semibold flex items-center gap-1 hover:opacity-80" style={{ color: C.primary }}>{t("nav.results")} <i className="fa-solid fa-arrow-right"></i></a>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          {featuredMeds.map((med, i) => (
            <div key={i} onClick={() => onMedClick(med)} className="rounded-xl border overflow-hidden transition-all hover:shadow-sm hover:-translate-y-0.5 cursor-pointer" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
              <div className="h-24 flex items-center justify-center relative" style={{ backgroundColor: C.mint }}>
                <i className="fa-solid fa-pills text-3xl" style={{ color: C.primary, opacity: 0.3 }}></i>
                <span className="absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: med.tag === "Best Seller" ? "#f59e0b" : med.tag === "Popular" ? C.primary : C.dark }}>{med.tag}</span>
                {med.rx && <span className="absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-200">Rx</span>}
              </div>
              <div className="p-2.5">
                <h4 className="font-bold text-xs" style={{ color: C.dark }}>{med.name}</h4>
                <p className="text-[10px]" style={{ color: "#9ca3af" }}>{med.dosage}</p>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-sm font-bold" style={{ color: C.primary }}>ETB {med.price}</span>
                  <button className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs" style={{ backgroundColor: C.primary }}>
                    <i className="fa-solid fa-plus"></i>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Prescription banner */}
        <div className="rounded-2xl p-5 text-white flex items-center justify-between gap-4 mb-6" style={{ backgroundColor: C.dark }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: "#ffffff20" }}>
              <i className="fa-solid fa-file-prescription"></i>
            </div>
            <div>
              <h3 className="font-bold text-sm">{t("reserve.prescription")}</h3>
              <p className="text-xs opacity-80">{t("reserve.uploadHint")}</p>
            </div>
          </div>
          <button className="bg-white font-bold px-5 py-2 rounded-xl text-xs shrink-0" style={{ color: C.dark }}>
            <i className="fa-solid fa-upload mr-1.5"></i>{t("reserve.confirm")}
          </button>
        </div>
      </div>
    </>
  );
}

function DetailView({ item, onBack, onReserve }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <BackBtn onClick={onBack} label={t("nav.back")} />
      <div className="grid md:grid-cols-5 gap-6">
        <div className="md:col-span-3 space-y-5">
          <div className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full" style={{ backgroundColor: C.mint, color: C.primary }}>{t("medicine.info")}</span>
            <h3 className="text-2xl font-bold mt-3" style={{ color: C.dark }}>{item.brand_name}</h3>
            <p className="text-sm mt-0.5" style={{ color: "#6b7280" }}>{item.generic_name}{item.dosage ? ` (${item.dosage})` : ""}</p>
            <div className="grid grid-cols-2 gap-4 border-t border-b py-4 my-4" style={{ borderColor: "#e5e7eb" }}>
              <div>
                <span className="text-[11px]" style={{ color: "#9ca3af" }}>{t("medicine.price")}</span>
                <p className="text-xl font-bold" style={{ color: C.primary }}>{item.price.toFixed(2)} {t("search.birr")}</p>
              </div>
              <div>
                <span className="text-[11px]" style={{ color: "#9ca3af" }}>{t("medicine.stock")}</span>
                <p className="text-xl font-bold" style={{ color: "#059669" }}>{item.quantity} {t("medicine.inStock")}</p>
              </div>
            </div>
            {item.is_controlled && (
              <div className="rounded-xl p-3 flex items-start gap-2 text-xs" style={{ backgroundColor: "#fffbeb", borderColor: "#fde68a", border: "1px solid" }}>
                <i className="fa-solid fa-triangle-exclamation mt-0.5" style={{ color: "#d97706" }}></i>
                <p style={{ color: "#92400e" }}>{t("medicine.controlled")}</p>
              </div>
            )}
          </div>
        </div>
        <div className="md:col-span-2 space-y-4">
          <div className="rounded-2xl border p-5" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
            <h4 className="text-xs font-bold flex items-center gap-1.5 mb-3" style={{ color: "#6b7280" }}>
              <i className="fa-solid fa-hospital" style={{ color: C.primary }}></i> {t("medicine.pharmacy")}
            </h4>
            <p className="font-semibold" style={{ color: C.dark }}>{item.pharmacy_name}</p>
            <p className="text-xs flex items-start gap-1.5 mt-2" style={{ color: "#6b7280" }}>
              <i className="fa-solid fa-location-dot mt-0.5" style={{ color: C.primary }}></i> {item.address}
            </p>
            <p className="text-xs flex items-center gap-1.5 mt-1.5" style={{ color: "#6b7280" }}>
              <i className="fa-solid fa-phone" style={{ color: C.primary }}></i> {item.phone_number}
            </p>
          </div>
          <button onClick={onReserve} className="w-full font-bold py-3.5 rounded-xl text-white transition-all hover:opacity-90 text-sm" style={{ backgroundColor: C.primary }}>
            <i className="fa-solid fa-calendar-check mr-2"></i>{t("medicine.reserve")}
          </button>
        </div>
      </div>
    </Screen>
  );
}

function ReserveView({ item, qty, setQty, phone, setPhone, preview, onFile, total, onSubmit, onBack, phoneErr, phoneTouched, setPhoneTouched, validatePhone }) {
  const { t } = useTranslation();
  return (
    <Screen className="max-w-lg mx-auto">
      <BackBtn onClick={onBack} label={t("nav.back")} />
      <h3 className="text-xl font-bold mb-5" style={{ color: C.dark }}>{t("reserve.title")}</h3>
      <div className="rounded-xl border p-4 flex items-center justify-between mb-6" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
        <div>
          <p className="font-semibold text-sm" style={{ color: C.dark }}>{item.brand_name}</p>
          <p className="text-xs" style={{ color: "#6b7280" }}>{item.pharmacy_name}</p>
        </div>
        <span className="font-bold" style={{ color: C.primary }}>{item.price.toFixed(2)} {t("search.birr")}</span>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-semibold mb-1.5 block" style={{ color: "#374151" }}>{t("reserve.quantity")}</label>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} className="w-10 h-10 rounded-lg text-sm font-bold border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>-</button>
            <span className="text-xl font-bold w-8 text-center" style={{ color: C.dark }}>{qty}</span>
            <button type="button" onClick={() => setQty(Math.min(item.quantity, qty + 1))} className="w-10 h-10 rounded-lg text-sm font-bold border transition-all hover:opacity-80" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>+</button>
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold mb-1.5 block" style={{ color: "#374151" }}>{t("reserve.phone")}</label>
          <input type="tel" placeholder={t("reserve.phonePlaceholder")} value={phone} onChange={e => { setPhone(e.target.value); if (phoneTouched) setPhoneErr(validatePhone(e.target.value)); }}
            onBlur={() => { setPhoneTouched(true); setPhoneErr(validatePhone(phone)); }}
            className="w-full border rounded-xl py-2.5 px-4 text-sm focus:outline-none" style={{ borderColor: phoneErr && phoneTouched ? "#ef4444" : "#e5e7eb", color: "#1f2937" }} required />
          {phoneErr && phoneTouched && <p className="text-xs mt-1" style={{ color: "#ef4444" }}>{phoneErr}</p>}
        </div>
        {item.is_controlled && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold block" style={{ color: "#374151" }}>{t("reserve.prescription")}</label>
            <div className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer relative hover:opacity-80 transition-all" style={{ borderColor: "#e5e7eb", backgroundColor: "#f9fafb" }}>
              <input type="file" accept="image/*" onChange={onFile} className="absolute inset-0 opacity-0 cursor-pointer" />
              {preview ? (
                <div className="flex flex-col items-center gap-2">
                  <img src={preview} className="w-16 h-16 object-cover rounded-lg" alt="rx" />
                  <span className="text-xs font-semibold" style={{ color: C.primary }}><i className="fa-solid fa-circle-check mr-1"></i>{t("reserve.prescriptionUploaded")}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <i className="fa-solid fa-camera text-2xl" style={{ color: "#9ca3af" }}></i>
                  <p className="text-xs" style={{ color: "#6b7280" }}>{t("reserve.uploadHint")}</p>
                </div>
              )}
            </div>
          </div>
        )}
        <div className="rounded-xl border p-4 flex justify-between items-center" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
          <span className="text-sm" style={{ color: "#6b7280" }}>{t("reserve.total")}</span>
          <span className="text-xl font-bold" style={{ color: C.primary }}>{total} {t("search.birr")}</span>
        </div>
        <button type="submit" className="w-full font-bold py-3 rounded-xl text-white transition-all hover:opacity-90 text-sm" style={{ backgroundColor: "#059669" }}>
          <i className="fa-solid fa-lock mr-2"></i>{t("reserve.confirm")}
        </button>
      </form>
    </Screen>
  );
}

function SuccessView({ booking, onHome }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <div className="max-w-md mx-auto text-center pt-8">
        <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl mx-auto mb-5" style={{ backgroundColor: "#d1fae5", color: "#059669" }}>
          <i className="fa-solid fa-circle-check"></i>
        </div>
        <h3 className="text-2xl font-bold mb-1" style={{ color: C.dark }}>{t("success.title")}</h3>
        <p className="text-sm mb-8" style={{ color: "#6b7280" }}>{t("success.message")}</p>
        <div className="rounded-xl border p-5 text-left space-y-3 relative overflow-hidden mb-6" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
          <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full" style={{ backgroundColor: C.mint }}></div>
          <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full" style={{ backgroundColor: C.mint }}></div>
          <div className="border-b pb-3" style={{ borderColor: "#e5e7eb" }}>
            <span className="text-[10px]" style={{ color: "#9ca3af" }}>{t("success.bookingId")}</span>
            <p className="font-mono font-bold" style={{ color: C.primary }}>{booking.reference}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div><span className="block" style={{ color: "#9ca3af" }}>{t("success.medicineName")}</span><span className="font-semibold" style={{ color: C.dark }}>{booking.medicine}</span></div>
            <div><span className="block" style={{ color: "#9ca3af" }}>{t("success.quantity")}</span><span className="font-semibold" style={{ color: C.dark }}>{booking.qty}</span></div>
            <div className="col-span-2"><span className="block" style={{ color: "#9ca3af" }}>{t("success.pharmacy")}</span><span className="font-semibold" style={{ color: C.primary }}>{booking.pharmacy}</span></div>
            <div className="col-span-2"><span className="block" style={{ color: "#9ca3af" }}>{t("success.payment")}</span><span className="text-lg font-bold" style={{ color: C.dark }}>{booking.totalPrice} {t("search.birr")}</span></div>
          </div>
        </div>
        <button onClick={onHome} className="w-full font-semibold py-3 rounded-xl border transition-all hover:opacity-80 text-sm" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", color: "#6b7280" }}>
          <i className="fa-solid fa-house mr-2"></i>{t("nav.backHome")}
        </button>
      </div>
    </Screen>
  );
}

function MedicineModal({ med, onClose }) {
  const { t } = useTranslation();
  if (!med) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="rounded-2xl border w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl" onClick={e => e.stopPropagation()} style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
        <div className="flex items-center justify-between p-5 border-b sticky top-0" style={{ backgroundColor: C.white, borderColor: "#e5e7eb", zIndex: 1 }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ backgroundColor: C.mint, color: C.primary }}>
              <i className="fa-solid fa-pills"></i>
            </div>
            <div>
              <h3 className="text-lg font-bold" style={{ color: C.dark }}>{med.name}</h3>
              <p className="text-xs" style={{ color: "#6b7280" }}>{med.dosage}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:opacity-80" style={{ backgroundColor: C.mint, color: "#6b7280" }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Price & Prescription Status */}
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px]" style={{ color: "#9ca3af" }}>{t("modal.price")}</span>
              <p className="text-2xl font-bold" style={{ color: C.primary }}>ETB {med.price}</p>
            </div>
            <div className="flex items-center gap-2">
              {med.rx ? (
                <span className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-100 text-amber-700 border border-amber-200 flex items-center gap-1">
                  <i className="fa-solid fa-prescription"></i> {t("modal.prescriptionRx")}
                </span>
              ) : (
                <span className="text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1" style={{ backgroundColor: "#d1fae5", color: "#065f46", border: "1px solid #a7f3d0" }}>
                  <i className="fa-solid fa-shop"></i> OTC
                </span>
              )}
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: med.tag === "Best Seller" ? "#f59e0b" : med.tag === "Popular" ? C.primary : C.dark }}>
                {med.tag}
              </span>
            </div>
          </div>

          {/* Indication */}
          <div className="rounded-xl p-4" style={{ backgroundColor: C.mint }}>
            <h4 className="text-xs font-bold flex items-center gap-1.5 mb-2" style={{ color: C.dark }}>
              <i className="fa-solid fa-circle-info" style={{ color: C.primary }}></i> {t("modal.indication")}
            </h4>
            <p className="text-sm leading-relaxed" style={{ color: "#374151" }}>{med.indication}</p>
          </div>

          {/* Dosage */}
          <div>
            <h4 className="text-xs font-bold flex items-center gap-1.5 mb-2" style={{ color: C.dark }}>
              <i className="fa-solid fa-clock" style={{ color: C.primary }}></i> {t("modal.dosage")}
            </h4>
            <p className="text-sm leading-relaxed" style={{ color: "#374151" }}>{med.dosageInfo}</p>
          </div>

          {/* Precautions */}
          <div className="rounded-xl p-4" style={{ backgroundColor: "#fffbeb", border: "1px solid #fde68a" }}>
            <h4 className="text-xs font-bold flex items-center gap-1.5 mb-2" style={{ color: "#92400e" }}>
              <i className="fa-solid fa-triangle-exclamation" style={{ color: "#d97706" }}></i> {t("modal.precautions")}
            </h4>
            <p className="text-sm leading-relaxed" style={{ color: "#78350f" }}>{med.precautions}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewHome() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [phone, setPhone] = useState("");
  const [qty, setQty] = useState(1);
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [prescriptionPreview, setPrescriptionPreview] = useState(null);
  const [booking, setBooking] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [screen, setScreen] = useState("HOME");
  const [error, setError] = useState("");
  const [userLat, setUserLat] = useState(null);
  const [userLon, setUserLon] = useState(null);
  const [locationName, setLocationName] = useState(t("location.notSet"));
  const [locationStatus, setLocationStatus] = useState("idle");
  const [showManual, setShowManual] = useState(false);
  const [manualLat, setManualLat] = useState("");
  const [manualLon, setManualLon] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [phoneErr, setPhoneErr] = useState(null);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [selectedMed, setSelectedMed] = useState(null);

  useEffect(() => {
    getLocation();
  }, []);

  function applyManualLocation() {
    const lat = parseFloat(manualLat);
    const lon = parseFloat(manualLon);
    if (isNaN(lat) || isNaN(lon)) { alert("እባክዎ ትክክለኛ ኬክሮስ እና ኬንትሮስ ያስገቡ"); return; }
    setUserLat(lat); setUserLon(lon);
    setLocationName(`${t("location.latitude")}: ${lat.toFixed(4)}, ${t("location.longitude")}: ${lon.toFixed(4)}`);
    setLocationStatus("success"); setShowManual(false);
  }

  function getLocation() {
    if (!navigator.geolocation) { setLocationStatus("error"); setLocationName(t("location.gpsUnavailable")); return; }
    setLocationStatus("loading"); setLocationName(t("location.loading"));
    navigator.geolocation.getCurrentPosition(
      pos => { const { latitude: lat, longitude: lon } = pos.coords; setUserLat(lat); setUserLon(lon); setLocationName(`${t("location.latitude")}: ${lat.toFixed(4)}, ${t("location.longitude")}: ${lon.toFixed(4)}`); setLocationStatus("success"); },
      () => { setLocationStatus("error"); setLocationName(t("location.error")); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSearch(e) {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true); setError("");
    try {
      const params = new URLSearchParams({ name: searchQuery });
      if (userLat && userLon) { params.append("lat", userLat); params.append("lon", userLon); }
      const res = await api.get(`/medicines/search?${params}`);
      if (res.data.length === 0) setError(t("search.noResults"));
      setSearchResults(res.data); setIsSearching(false); setScreen("RESULTS");
    } catch { setError(t("common.error")); setIsSearching(false); }
  }

  async function handleReserve(e) {
    e.preventDefault();
    const err = validatePhone(phone); setPhoneErr(err); setPhoneTouched(true);
    if (err) return;
    if (selectedItem.is_controlled && !prescriptionFile) { alert(t("reserve.needPrescription")); return; }
    try {
      const res = await api.post("/reservations", { pharmacy_id: selectedItem.pharmacy_id, medicine_id: selectedItem.medicine_id, quantity: qty, patient_phone: phone, prescription_url: null });
      setBooking({ reference: "RES-" + res.data.reservation_id, pharmacy: selectedItem.pharmacy_name, medicine: `${selectedItem.brand_name}${selectedItem.dosage ? " (" + selectedItem.dosage + ")" : ""}`, qty, totalPrice: (selectedItem.price * qty).toFixed(2), phone });
      setScreen("SUCCESS");
    } catch (err) { alert(err.response?.data?.error || t("common.error")); }
  }

  function handleFile(e) {
    const f = e.target.files[0];
    if (f) { setPrescriptionFile(f); setPrescriptionPreview(URL.createObjectURL(f)); }
  }

  function reset() {
    setScreen("HOME"); setSearchQuery(""); setPrescriptionPreview(null); setPrescriptionFile(null);
    setPhone(""); setQty(1); setShowManual(false); setManualLat(""); setManualLon("");
  }

  const total = selectedItem ? (selectedItem.price * qty).toFixed(2) : "0.00";
  const isResults = screen === "RESULTS";

  return (
    <div className="min-h-screen" style={{ backgroundColor: C.white }}>
      {!isResults && <TopNav activeScreen={screen} setActiveScreen={setScreen} searchResults={searchResults} selectedItem={selectedItem} />}

      {screen === "HOME" && <HomeView searchQuery={searchQuery} setSearchQuery={setSearchQuery} error={error} isSearching={isSearching} handleSearch={handleSearch} userLat={userLat} userLon={userLon} locationName={locationName} getLocation={getLocation} locationStatus={locationStatus} showManualInput={showManual} setShowManualInput={setShowManual} manualLat={manualLat} setManualLat={setManualLat} manualLon={manualLon} setManualLon={setManualLon} applyManualLocation={applyManualLocation} onMedClick={setSelectedMed} setUserLat={setUserLat} setUserLon={setUserLon} setLocationName={setLocationName} setLocationStatus={setLocationStatus} />}

      {isResults && (
        <>
          <div className="sticky top-0 z-40 border-b px-4 py-2 flex items-center justify-between" style={{ backgroundColor: "#fffffffa", borderColor: "#e5e7eb" }}>
            <button onClick={() => setScreen("HOME")} className="inline-flex items-center gap-1.5 text-xs transition-colors hover:opacity-80" style={{ color: "#6b7280" }}>
              <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
              <span>{t("nav.back")}</span>
            </button>
            <button onClick={() => setShowMap(!showMap)} className="text-[11px] font-medium px-3 py-1.5 rounded-lg transition-all flex items-center gap-1" style={{ backgroundColor: showMap ? C.primary : "#f0f9fa", color: showMap ? C.white : C.primary, border: showMap ? "none" : `1px solid ${C.primary}` }}>
              <i className={`fa-solid ${showMap ? "fa-list" : "fa-map"}`}></i>
              <span>{showMap ? t("search.showList") : t("search.showMap")}</span>
            </button>
          </div>
          {showMap ? (
            <div className="p-3">
              <MapView results={searchResults} userLat={userLat} userLon={userLon} height="calc(100vh - 180px)" onPharmacyClick={item => { setSelectedItem(item); setScreen("DETAIL"); }} />
            </div>
          ) : (
            <SearchResults results={searchResults} query={searchQuery} onBack={() => setScreen("HOME")} onSelect={item => { setSelectedItem(item); setScreen("DETAIL"); }} />
          )}
        </>
      )}

      {screen === "DETAIL" && selectedItem && <DetailView item={selectedItem} onBack={() => setScreen("RESULTS")} onReserve={() => setScreen("RESERVE")} />}
      {screen === "RESERVE" && selectedItem && <ReserveView item={selectedItem} qty={qty} setQty={setQty} phone={phone} setPhone={setPhone} preview={prescriptionPreview} onFile={handleFile} total={total} onSubmit={handleReserve} onBack={() => setScreen("DETAIL")} phoneErr={phoneErr} phoneTouched={phoneTouched} setPhoneTouched={setPhoneTouched} validatePhone={validatePhone} />}
      {screen === "SUCCESS" && booking && <SuccessView booking={booking} onHome={reset} />}

      <MedicineModal med={selectedMed} onClose={() => setSelectedMed(null)} />

      {!isResults && screen !== "DETAIL" && screen !== "RESERVE" && screen !== "SUCCESS" && (
        <footer className="text-center py-6 border-t text-xs" style={{ borderColor: "#e5e7eb", color: "#9ca3af" }}>
          <p>&copy; 2026 MedFinder &mdash; {t("app.tagline")}</p>
        </footer>
      )}
    </div>
  );
}