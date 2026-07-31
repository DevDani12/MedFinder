import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslation } from "react-i18next";

export default function LocationPicker({ latitude, longitude, onLocationChange, height = "300px" }) {
  const { t } = useTranslation();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markerRef = useRef(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  useEffect(() => {
    if (mapInstance.current) return;
    const container = mapRef.current;
    if (!container) return;

    const map = L.map(container, {
      zoomControl: true,
      attributionControl: false,
    }).setView([9.03, 38.74], 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    map.on("click", (e) => {
      const { lat, lng } = e.latlng;
      placeMarker(lat, lng);
      onLocationChange(lat, lng);
    });

    mapInstance.current = map;

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  function placeMarker(lat, lng) {
    const map = mapInstance.current;
    if (!map) return;

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.marker([lat, lng], {
        draggable: true,
      }).addTo(map);

      markerRef.current.on("dragend", () => {
        const pos = markerRef.current.getLatLng();
        onLocationChange(pos.lat, pos.lng);
      });
    }
    map.setView([lat, lng], map.getZoom());
  }

  useEffect(() => {
    if (latitude != null && longitude != null && mapInstance.current) {
      placeMarker(latitude, longitude);
    }
  }, [latitude, longitude]);

  function getCurrentLocation() {
    if (!navigator.geolocation) return;
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        placeMarker(lat, lng);
        onLocationChange(lat, lng);
        setGpsLoading(false);
      },
      () => { setGpsLoading(false); alert(t("location.error")); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={getCurrentLocation}
          disabled={gpsLoading}
          className="text-xs font-medium px-3 py-1.5 rounded-lg transition-all hover:opacity-90 disabled:opacity-60 flex items-center gap-1.5"
          style={{ backgroundColor: "#008E9B", color: "white" }}
        >
          <i className={`fa-solid ${gpsLoading ? "fa-circle-notch animate-spin" : "fa-location-dot"}`}></i>
          <span>{gpsLoading ? t("location.loading") : t("location.getLocation")}</span>
        </button>
        <span className="text-xs" style={{ color: "#6b7280" }}>{t("search.showMap")}</span>
      </div>
      <div
        ref={mapRef}
        style={{ width: "100%", height, borderRadius: "12px", overflow: "hidden", border: "1px solid #e5e7eb", cursor: "crosshair" }}
      />
      {latitude != null && longitude != null && (
        <p className="text-xs" style={{ color: "#6b7280" }}>
          {t("location.latitude")}: {latitude.toFixed(4)} | {t("location.longitude")}: {longitude.toFixed(4)}
        </p>
      )}
    </div>
  );
}
