import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function getIcon() {
  return L.divIcon({
    className: "custom-marker",
    html: '<div style="background:#14b8a6;color:#020617;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)"><i class="fa-solid fa-hospital"></i></div>',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

function getCurrentIcon() {
  return L.divIcon({
    className: "custom-marker-current",
    html: '<div style="background:#3b82f6;color:white;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)"><i class="fa-solid fa-location-dot"></i></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -24],
  });
}

export default function MapView({ results, userLat, userLon, height = "400px", onPharmacyClick }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef([]);

  useEffect(() => {
    if (mapInstance.current) return;

    const container = mapRef.current;
    if (!container) return;

    const map = L.map(container, {
      zoomControl: true,
      attributionControl: false,
    }).setView([userLat || 9.03, userLon || 38.74], 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    mapInstance.current = map;

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current = [];

    if (userLat && userLon) {
      const currentMarker = L.marker([userLat, userLon], { icon: getCurrentIcon() }).addTo(map);
      currentMarker.bindPopup("<b>እርስዎ እዚህ ነዎት</b><br/>Your Location");
      markersRef.current.push(currentMarker);
    }

    if (results && results.length > 0) {
      const bounds = [];
      results.forEach((item) => {
        if (!item.latitude || !item.longitude) return;
        const lat = parseFloat(item.latitude);
        const lon = parseFloat(item.longitude);
        const marker = L.marker([lat, lon], { icon: getIcon() }).addTo(map);

        const popupContent = `
          <div style="font-family:sans-serif;min-width:180px">
            <b style="color:#14b8a6;font-size:14px">${item.brand_name}</b>
            <p style="margin:4px 0 2px;font-size:12px;color:#555">${item.pharmacy_name}</p>
            <p style="margin:2px 0;font-size:12px;color:#333">${item.price.toFixed(2)} ብር</p>
            ${item.distance ? `<p style="margin:2px 0;font-size:11px;color:#888">ርቀት: ${item.distance} ኪ.ሜ</p>` : ""}
          </div>
        `;
        marker.bindPopup(popupContent);
        if (onPharmacyClick) {
          marker.on("click", () => onPharmacyClick(item));
        }
        markersRef.current.push(marker);
        bounds.push([lat, lon]);
      });

      if (bounds.length > 0) {
        if (userLat && userLon) bounds.push([userLat, userLon]);
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [results, userLat, userLon]);

  return (
    <div
      ref={mapRef}
      style={{ width: "100%", height, borderRadius: "16px", overflow: "hidden", border: "1px solid rgba(51,65,85,0.5)" }}
    />
  );
}