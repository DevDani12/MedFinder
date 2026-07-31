import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";
import SearchResults from "../components/SearchResults";
import MapView from "../components/MapView";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { validatePhone } from "../utils/validation";

const totalPages = ["HOME", "RESULTS", "DETAIL", "RESERVE", "SUCCESS"];

function NavTabs({ active, onTabChange, resultCount, hasSelection }) {
  const { t } = useTranslation();
  const tabs = [
    { key: "HOME", icon: "fa-solid fa-house", label: t("nav.home"), enabled: true },
    { key: "RESULTS", icon: "fa-solid fa-pills", label: t("nav.results"), enabled: resultCount > 0 },
    { key: "DETAIL", icon: "fa-solid fa-circle-info", label: t("nav.detail"), enabled: hasSelection },
  ];

  return (
    <div className="flex items-center gap-2 p-1 bg-slate-800/50 border border-slate-700/50 rounded-2xl">
      {tabs.map(tab => (
        <button
          key={tab.key}
          disabled={!tab.enabled}
          onClick={() => onTabChange(tab.key)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
            !tab.enabled
              ? "text-slate-600 cursor-not-allowed"
              : active === tab.key
                ? "bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-700/50"
          }`}
        >
          <i className={tab.icon}></i>
          <span className="hidden sm:inline">{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

function TopNavbar({ activeScreen, setActiveScreen, searchResults, selectedItem }) {
  const { t } = useTranslation();
  return (
    <nav className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-teal-500 flex items-center justify-center text-slate-950">
              <i className="fa-solid fa-heart-pulse"></i>
            </div>
            <Link to="/" className="text-xl font-bold text-white">
              <span className="text-teal-400">{t("app.title")}</span>
            </Link>
          </div>

          <NavTabs
            active={activeScreen}
            onTabChange={setActiveScreen}
            resultCount={searchResults.length}
            hasSelection={!!selectedItem}
          />

          <LanguageSwitcher minimal />
        </div>
      </div>
    </nav>
  );
}

function BackButton({ onClick, label }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors mb-6 group"
    >
      <i className="fa-solid fa-arrow-left group-hover:-translate-x-1 transition-transform"></i>
      <span>{label}</span>
    </button>
  );
}

function ScreenWrapper({ children, className = "" }) {
  return (
    <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 ${className}`}>
      {children}
    </div>
  );
}

function HomeScreen({ searchQuery, setSearchQuery, error, isSearching, handleSearch, quickMeds, userLat, userLon, locationName, getLocation, locationStatus, showManualInput, setShowManualInput, manualLat, setManualLat, manualLon, setManualLon, applyManualLocation, setUserLat, setUserLon, setLocationName, setLocationStatus }) {
  const { t } = useTranslation();
  return (
    <ScreenWrapper>
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-4">
            <span className="text-teal-400">{t("search.title")}</span>
          </h1>
          <p className="text-slate-400 text-lg">
            {t("search.subtitle")}
          </p>
        </div>

        <div className="bg-gradient-to-br from-teal-500 to-teal-700 rounded-2xl p-6 sm:p-8 text-slate-950 mb-8 shadow-2xl shadow-teal-500/20">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center text-xl">
              <i className="fa-solid fa-map-pin"></i>
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-lg">{t("location.current")}</h4>
              <p className="text-sm opacity-80 truncate">{locationName}</p>
              {userLat && userLon && (
                <p className="text-xs opacity-60 mt-0.5">{userLat.toFixed(4)}, {userLon.toFixed(4)}</p>
              )}
            </div>
            <button
              onClick={getLocation}
              disabled={locationStatus === "loading"}
              className="ml-auto bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-all disabled:opacity-60"
            >
              <i className={`fa-solid ${locationStatus === "loading" ? "fa-circle-notch animate-spin" : "fa-location-dot"}`}></i>
              <span className="hidden sm:inline">{locationStatus === "loading" ? t("location.loading") : locationStatus === "error" ? t("location.retry") : t("location.getLocation")}</span>
            </button>
          </div>
          {locationStatus === "error" && !showManualInput && (
            <div className="flex gap-2 mt-1">
              <button
                onClick={() => { setUserLat(9.03); setUserLon(38.74); setLocationName("Addis Ababa (Default)"); setLocationStatus("success"); }}
                className="text-xs underline opacity-70 hover:opacity-100"
              >
                {t("location.useDefault")}
              </button>
              <button
                onClick={() => setShowManualInput(true)}
                className="text-xs underline opacity-70 hover:opacity-100"
              >
                {t("location.manual")}
              </button>
            </div>
          )}
          {showManualInput && (
            <div className="border-t border-white/15 pt-3 mt-2 space-y-2">
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  placeholder={t("location.latitude")}
                  value={manualLat}
                  onChange={e => setManualLat(e.target.value)}
                  className="w-1/2 bg-white/10 border border-white/20 rounded-lg py-1.5 px-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/40"
                />
                <input
                  type="number"
                  step="any"
                  placeholder={t("location.longitude")}
                  value={manualLon}
                  onChange={e => setManualLon(e.target.value)}
                  className="w-1/2 bg-white/10 border border-white/20 rounded-lg py-1.5 px-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/40"
                />
              </div>
              <button
                onClick={applyManualLocation}
                className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-lg transition-all"
              >
                {t("location.apply")}
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSearch} className="max-w-2xl mx-auto space-y-4">
          <label className="block text-sm font-semibold text-slate-300">
            {t("search.enterName")}
          </label>
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-5 top-1/2 -translate-y-1/2 text-slate-400"></i>
            <input
              type="text"
              placeholder={t("search.placeholder")}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400/30 transition-all text-base"
            />
          </div>

          {error && (
            <p className="text-sm text-red-400 flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation"></i>
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSearching}
            className="w-full bg-teal-500 hover:bg-teal-400 text-slate-950 py-4 rounded-2xl font-bold text-base shadow-lg shadow-teal-500/20 flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSearching ? (
              <i className="fa-solid fa-circle-notch animate-spin"></i>
            ) : (
              <i className="fa-solid fa-magnifying-glass"></i>
            )}
            <span>{isSearching ? t("search.searching") : t("search.button")}</span>
          </button>
        </form>

        <div className="mt-10 text-center">
          <h4 className="text-sm font-semibold text-slate-400 mb-4">{t("search.quickMeds")}</h4>
          <div className="flex flex-wrap justify-center gap-3">
            {quickMeds.map(med => (
              <button
                key={med.id}
                onClick={() => setSearchQuery(med.name)}
                className="bg-slate-800 text-slate-300 border border-slate-700 px-4 py-2 rounded-full text-sm hover:border-teal-500 hover:text-teal-400 transition-all hover:shadow-lg hover:shadow-teal-500/5"
              >
                + {med.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </ScreenWrapper>
  );
}

function DetailScreen({ item, onBack, onReserve }) {
  const { t } = useTranslation();
  return (
    <ScreenWrapper className="max-w-3xl mx-auto">
      <BackButton onClick={onBack} label={t("nav.back")} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 space-y-5">
            <div>
              <span className="text-xs bg-teal-500/10 text-teal-400 border border-teal-500/20 px-3 py-1 rounded-full font-semibold uppercase tracking-wide">
                {t("medicine.info")}
              </span>
              <h3 className="text-3xl font-bold text-white mt-3">{item.brand_name}</h3>
              <p className="text-slate-400 mt-1">{item.generic_name}{item.dosage ? ` (${item.dosage})` : ""}</p>
            </div>

            <div className="grid grid-cols-2 gap-6 border-t border-b border-slate-700/30 py-5">
              <div>
                <span className="text-xs text-slate-500 block mb-1">{t("medicine.price")}</span>
                <span className="text-2xl font-bold text-teal-400">{item.price.toFixed(2)} {t("search.birr")}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block mb-1">{t("medicine.stock")}</span>
                <span className="text-2xl font-bold text-emerald-400">{item.quantity} {t("medicine.inStock")}</span>
              </div>
            </div>

            <div>
              <span className="text-xs text-slate-500 block mb-1">{t("medicine.expiry")}</span>
              <span className="text-base text-slate-300 font-semibold flex items-center gap-2">
                <i className="fa-solid fa-calendar-days text-slate-500"></i>
                {item.expiry_date}
              </span>
            </div>

            {item.is_controlled && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-amber-400 flex items-start gap-3">
                <i className="fa-solid fa-triangle-exclamation mt-0.5"></i>
                <p className="text-sm leading-relaxed">
                  {t("medicine.controlled")}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 space-y-4">
            <h4 className="text-sm font-bold text-slate-400 flex items-center gap-2">
              <i className="fa-solid fa-hospital text-teal-500"></i>
              {t("medicine.pharmacy")}
            </h4>
            <p className="text-lg font-semibold text-white">{item.pharmacy_name}</p>
            <p className="text-sm text-slate-400 flex items-start gap-2">
              <i className="fa-solid fa-location-dot text-teal-500 mt-0.5"></i>
              {item.address}
            </p>
            <p className="text-sm text-slate-400 flex items-center gap-2">
              <i className="fa-solid fa-phone text-teal-500"></i>
              {item.phone_number}
            </p>
          </div>

          <button
            onClick={onReserve}
            className="w-full bg-teal-500 hover:bg-teal-400 text-slate-950 py-4 rounded-2xl font-bold text-base shadow-lg shadow-teal-500/20 flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <i className="fa-solid fa-calendar-check"></i>
            <span>{t("medicine.reserve")}</span>
          </button>
        </div>
      </div>
    </ScreenWrapper>
  );
}

function ReserveScreen({ item, reservationQuantity, setReservationQuantity, reservationPhone, setReservationPhone, prescriptionPreview, handleFileChange, totalPrice, onSubmit, onBack, phoneError, phoneTouched, setPhoneTouched, validatePhone }) {
  const { t } = useTranslation();
  return (
    <ScreenWrapper className="max-w-2xl mx-auto">
      <BackButton onClick={onBack} label={t("nav.back")} />

      <h3 className="text-2xl font-bold text-white mb-6">{t("reserve.title")}</h3>

      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 flex items-center justify-between mb-8">
        <div>
          <p className="font-semibold text-white text-lg">{item.brand_name}</p>
          <p className="text-sm text-slate-400">{item.pharmacy_name.split(" (")[0]}</p>
        </div>
        <span className="text-lg font-bold text-teal-400">{item.price.toFixed(2)} {t("search.birr")} / {t("reserve.quantity")}</span>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-300 mb-2">{t("reserve.quantity")}</label>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setReservationQuantity(Math.max(1, reservationQuantity - 1))}
              className="w-12 h-12 bg-slate-800 rounded-xl text-xl font-bold text-slate-300 hover:bg-slate-700 border border-slate-700 transition-all active:scale-95"
            >
              -
            </button>
            <span className="text-2xl font-bold w-10 text-center text-white">{reservationQuantity}</span>
            <button
              type="button"
              onClick={() => setReservationQuantity(Math.min(item.quantity, reservationQuantity + 1))}
              className="w-12 h-12 bg-slate-800 rounded-xl text-xl font-bold text-slate-300 hover:bg-slate-700 border border-slate-700 transition-all active:scale-95"
            >
              +
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-300 mb-2">{t("reserve.phone")}</label>
          <input
            type="tel"
            placeholder={t("reserve.phonePlaceholder")}
            value={reservationPhone}
            onChange={e => { setReservationPhone(e.target.value); if (phoneTouched) setPhoneError(validatePhone(e.target.value)); }}
            onBlur={() => { setPhoneTouched(true); setPhoneError(validatePhone(reservationPhone)); }}
            className={`w-full bg-slate-800 border ${phoneError && phoneTouched ? "border-red-400" : "border-slate-700"} rounded-2xl py-3.5 px-5 text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400/30 transition-all`}
            required
          />
          {phoneError && phoneTouched && <p className="text-xs text-red-400 mt-1">{phoneError}</p>}
        </div>

        {item.is_controlled && (
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-300">{t("reserve.prescription")}</label>
            <div className="border-2 border-dashed border-slate-700 bg-slate-950/50 rounded-2xl p-8 text-center cursor-pointer relative hover:border-teal-500 transition-all group">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              {prescriptionPreview ? (
                <div className="flex flex-col items-center gap-3">
                  <img src={prescriptionPreview} className="w-24 h-24 object-cover rounded-xl border border-slate-700" alt="prescription" />
                  <span className="text-sm text-teal-400 font-semibold flex items-center gap-2">
                    <i className="fa-solid fa-circle-check"></i> {t("reserve.prescriptionUploaded")}
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <i className="fa-solid fa-camera text-slate-500 text-3xl group-hover:text-teal-400 transition-colors"></i>
                  <p className="text-slate-400">
                    {t("reserve.uploadHint")}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 flex justify-between items-center">
          <span className="text-slate-400">{t("reserve.total")}</span>
          <span className="text-2xl font-bold text-teal-400">{totalPrice} {t("search.birr")}</span>
        </div>

        <button
          type="submit"
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-4 rounded-2xl font-bold text-base shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-3 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <i className="fa-solid fa-lock"></i>
          <span>{t("reserve.confirm")}</span>
        </button>
      </form>
    </ScreenWrapper>
  );
}

function SuccessScreen({ bookingSuccess, onHome }) {
  const { t } = useTranslation();
  return (
    <ScreenWrapper>
      <div className="max-w-lg mx-auto text-center pt-12">
        <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-4xl mx-auto shadow-2xl shadow-emerald-500/10 mb-6">
          <i className="fa-solid fa-circle-check"></i>
        </div>
        <h3 className="text-3xl font-bold text-white mb-2">{t("success.title")}</h3>
        <p className="text-slate-400 mb-10">
          {t("success.message")}
        </p>

        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 text-left space-y-4 relative overflow-hidden mb-8">
          <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-900 rounded-full"></div>
          <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-900 rounded-full"></div>

          <div className="border-b border-dashed border-slate-700 pb-4">
            <span className="text-xs text-slate-500 block mb-1">{t("success.bookingId")}</span>
            <span className="text-lg font-mono font-bold text-teal-400 tracking-wider">{bookingSuccess.reference}</span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-slate-500 block mb-1">{t("success.medicineName")}</span>
              <span className="font-semibold text-white">{bookingSuccess.medicine}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block mb-1">{t("success.quantity")}</span>
              <span className="font-semibold text-white">{bookingSuccess.qty}</span>
            </div>
            <div className="col-span-2">
              <span className="text-xs text-slate-500 block mb-1">{t("success.pharmacy")}</span>
              <span className="font-semibold text-teal-400">{bookingSuccess.pharmacy}</span>
            </div>
            <div className="col-span-2">
              <span className="text-xs text-slate-500 block mb-1">{t("success.payment")}</span>
              <span className="text-xl font-bold text-white">{bookingSuccess.totalPrice} {t("search.birr")}</span>
            </div>
          </div>
        </div>

        <button
          onClick={onHome}
          className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 py-4 rounded-2xl font-bold text-base transition-all hover:shadow-lg"
        >
          <i className="fa-solid fa-house mr-2"></i>
          {t("nav.backHome")}
        </button>
      </div>
    </ScreenWrapper>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [reservationPhone, setReservationPhone] = useState("");
  const [reservationQuantity, setReservationQuantity] = useState(1);
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [prescriptionPreview, setPrescriptionPreview] = useState(null);
  const [bookingSuccess, setBookingSuccess] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [activeScreen, setActiveScreen] = useState("HOME");
  const [error, setError] = useState("");
  const [userLat, setUserLat] = useState(null);
  const [userLon, setUserLon] = useState(null);
  const [locationName, setLocationName] = useState(t("location.notSet"));
  const [locationStatus, setLocationStatus] = useState("idle");
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualLat, setManualLat] = useState("");
  const [manualLon, setManualLon] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [phoneError, setPhoneError] = useState(null);
  const [phoneTouched, setPhoneTouched] = useState(false);

  useEffect(() => {
    getLocation();
  }, []);

  function applyManualLocation() {
    const lat = parseFloat(manualLat);
    const lon = parseFloat(manualLon);
    if (isNaN(lat) || isNaN(lon)) {
      alert("እባክዎ ትክክለኛ ኬክሮስ እና ኬንትሮስ ያስገቡ");
      return;
    }
    setUserLat(lat);
    setUserLon(lon);
    setLocationName(`${t("location.latitude")}: ${lat.toFixed(4)}, ${t("location.longitude")}: ${lon.toFixed(4)}`);
    setLocationStatus("success");
    setShowManualInput(false);
  }

  function getLocation() {
    if (!navigator.geolocation) {
      setLocationStatus("error");
      setLocationName(t("location.gpsUnavailable"));
      return;
    }

    setLocationStatus("loading");
    setLocationName(t("location.loading"));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        setUserLat(lat);
        setUserLon(lon);
        setLocationName(`${t("location.latitude")}: ${lat.toFixed(4)}, ${t("location.longitude")}: ${lon.toFixed(4)}`);
        setLocationStatus("success");
      },
      () => {
        setLocationStatus("error");
        setLocationName(t("location.error"));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSearch(e) {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setError("");

    try {
      const params = new URLSearchParams({ name: searchQuery });
      if (userLat && userLon) {
        params.append("lat", userLat);
        params.append("lon", userLon);
      }
      const response = await api.get(`/medicines/search?${params}`);

      const results = response.data;

      if (results.length === 0) {
        setError(t("search.noResults"));
      }

      setSearchResults(results);
      setIsSearching(false);
      setActiveScreen("RESULTS");
    } catch (err) {
      console.log(err);
      setError(t("common.error"));
      setIsSearching(false);
    }
  }

  async function handleReserveSubmit(e) {
    e.preventDefault();
    const phoneErr = validatePhone(reservationPhone);
    setPhoneError(phoneErr);
    setPhoneTouched(true);
    if (phoneErr) return;

    if (selectedItem.is_controlled && !prescriptionFile) {
      alert(t("reserve.needPrescription"));
      return;
    }

    try {
      const response = await api.post("/reservations", {
        pharmacy_id: selectedItem.pharmacy_id,
        medicine_id: selectedItem.medicine_id,
        quantity: reservationQuantity,
        patient_phone: reservationPhone,
        prescription_url: null
      });

      setBookingSuccess({
        reference: "RES-" + response.data.reservation_id,
        pharmacy: selectedItem.pharmacy_name,
        medicine: `${selectedItem.brand_name}${selectedItem.dosage ? " (" + selectedItem.dosage + ")" : ""}`,
        qty: reservationQuantity,
        totalPrice: (selectedItem.price * reservationQuantity).toFixed(2),
        phone: reservationPhone
      });
      setActiveScreen("SUCCESS");
    } catch (err) {
      const msg = err.response?.data?.error || t("common.error");
      alert(msg);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files[0];
    if (file) {
      setPrescriptionFile(file);
      setPrescriptionPreview(URL.createObjectURL(file));
    }
  }

  function resetToHome() {
    setActiveScreen("HOME");
    setSearchQuery("");
    setPrescriptionPreview(null);
    setPrescriptionFile(null);
    setReservationPhone("");
    setReservationQuantity(1);
    setShowManualInput(false);
    setManualLat("");
    setManualLon("");
  }

  const quickMeds = [
    { name: "Panadol", id: 101 },
    { name: "Amoxil", id: 102 },
    { name: "Insulin", id: 103 },
    { name: "Lipitor", id: 104 }
  ];

  const totalPrice = selectedItem
    ? (selectedItem.price * reservationQuantity).toFixed(2)
    : "0.00";

  const isResultsScreen = activeScreen === "RESULTS";

  return (
    <div className="min-h-screen bg-slate-950">
      {!isResultsScreen && (
        <TopNavbar
          activeScreen={activeScreen}
          setActiveScreen={setActiveScreen}
          searchResults={searchResults}
          selectedItem={selectedItem}
        />
      )}

      {activeScreen === "HOME" && (
        <HomeScreen
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          error={error}
          isSearching={isSearching}
          handleSearch={handleSearch}
          quickMeds={quickMeds}
          userLat={userLat}
          userLon={userLon}
          locationName={locationName}
          getLocation={getLocation}
          locationStatus={locationStatus}
          showManualInput={showManualInput}
          setShowManualInput={setShowManualInput}
          manualLat={manualLat}
          setManualLat={setManualLat}
          manualLon={manualLon}
          setManualLon={setManualLon}
          applyManualLocation={applyManualLocation}
          setUserLat={setUserLat}
          setUserLon={setUserLon}
          setLocationName={setLocationName}
          setLocationStatus={setLocationStatus}
        />
      )}

      {isResultsScreen && (
        <>
          <div className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/50 px-4 py-2 flex items-center justify-between">
            <button
              onClick={() => setActiveScreen("HOME")}
              className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
            >
              <i className="fa-solid fa-arrow-left"></i>
              <span>{t("nav.back")}</span>
            </button>
            <button
              onClick={() => setShowMap(!showMap)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                showMap ? "bg-teal-500 text-slate-950" : "bg-slate-800 text-slate-400 hover:text-white border border-slate-700"
              }`}
            >
              <i className={`fa-solid ${showMap ? "fa-list" : "fa-map"}`}></i>
              <span>{showMap ? t("search.showList") : t("search.showMap")}</span>
            </button>
          </div>
          {showMap ? (
            <div className="p-4">
              <MapView
                results={searchResults}
                userLat={userLat}
                userLon={userLon}
                height="calc(100vh - 200px)"
                onPharmacyClick={(item) => { setSelectedItem(item); setActiveScreen("DETAIL"); }}
              />
            </div>
          ) : (
            <SearchResults
              results={searchResults}
              query={searchQuery}
              onBack={() => setActiveScreen("HOME")}
              onSelect={(item) => { setSelectedItem(item); setActiveScreen("DETAIL"); }}
            />
          )}
        </>
      )}

      {activeScreen === "DETAIL" && selectedItem && (
        <DetailScreen
          item={selectedItem}
          onBack={() => setActiveScreen("RESULTS")}
          onReserve={() => setActiveScreen("RESERVE")}
        />
      )}

      {activeScreen === "RESERVE" && selectedItem && (
        <ReserveScreen
          item={selectedItem}
          reservationQuantity={reservationQuantity}
          setReservationQuantity={setReservationQuantity}
          reservationPhone={reservationPhone}
          setReservationPhone={setReservationPhone}
          prescriptionPreview={prescriptionPreview}
          handleFileChange={handleFileChange}
          totalPrice={totalPrice}
          onSubmit={handleReserveSubmit}
          onBack={() => setActiveScreen("DETAIL")}
          phoneError={phoneError}
          phoneTouched={phoneTouched}
          setPhoneTouched={setPhoneTouched}
          validatePhone={validatePhone}
        />
      )}

      {activeScreen === "SUCCESS" && bookingSuccess && (
        <SuccessScreen
          bookingSuccess={bookingSuccess}
          onHome={resetToHome}
        />
      )}

      {!isResultsScreen && (
        <footer className="text-center py-8 border-t border-slate-800/50 text-slate-500 text-sm mt-12">
          <p>&copy; 2026 MedFinder &mdash; {t("app.tagline")}</p>
        </footer>
      )}
    </div>
  );
}