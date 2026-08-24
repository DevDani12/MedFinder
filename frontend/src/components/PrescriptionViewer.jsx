import { useState } from "react";
import { useTranslation } from "react-i18next";
import { API_ORIGIN } from "../api/axios";

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url}`;
}

const C = { primary: "#008E9B", mint: "#EDF6F7" };

export default function PrescriptionViewer({ url, size = 44, showLabel = true }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const src = resolveMediaUrl(url);
  if (!src) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t("reserve.viewPrescription")}
        className="inline-flex items-center gap-1.5 rounded-lg border transition-all hover:opacity-80"
        style={{ backgroundColor: C.mint, borderColor: "#d4edee", padding: showLabel ? "4px 10px" : "4px" }}
      >
        <img src={src} alt="prescription" width={size} height={size} className="rounded-md object-cover" style={{ border: "1px solid #d4edee" }} />
        {showLabel && <span className="text-xs font-medium" style={{ color: C.primary }}>{t("reserve.viewPrescription")}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setOpen(false)}>
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl shadow-xl" style={{ backgroundColor: "#fff" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "#e5e7eb" }}>
              <h3 className="text-sm font-bold" style={{ color: "#083F4D" }}>{t("reserve.prescription")}</h3>
              <button onClick={() => setOpen(false)} className="w-8 h-8 rounded-full flex items-center justify-center transition-all hover:opacity-80" style={{ backgroundColor: C.mint, color: "#6b7280" }}>
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <div className="p-4 overflow-auto max-h-[75vh]">
              <img src={src} alt="prescription" className="w-full rounded-xl object-contain" />
              <a href={src} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium mt-3 px-3 py-2 rounded-lg transition-all hover:opacity-80"
                style={{ backgroundColor: C.primary, color: "#fff" }}>
                <i className="fa-solid fa-up-right-from-square"></i>
                {t("reserve.viewPrescription")}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}