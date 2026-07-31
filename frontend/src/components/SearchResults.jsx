import { useTranslation } from "react-i18next";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

export default function SearchResults({ results, query, onBack, onSelect }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: C.mint }}>
      <div className="px-4 pt-4 pb-2" style={{ backgroundColor: C.white }}>
        <button onClick={onBack}
          className="inline-flex items-center gap-2 text-sm transition-colors mb-3 hover:opacity-80" style={{ color: "#6b7280" }}>
          <i className="fa-solid fa-arrow-left" style={{ color: C.primary }}></i>
          <span>{t("nav.back")}</span>
        </button>
        <p className="text-xs mb-1" style={{ color: "#6b7280" }}>{t("search.resultsFor")}:</p>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold" style={{ color: C.dark }}>
            "<span style={{ color: C.primary }}>{query}</span>"
          </h2>
          <span className="text-xs font-medium px-3 py-1 rounded-full" style={{ backgroundColor: C.mint, color: C.primary }}>
            {results.length} {t("search.found")}
          </span>
        </div>
      </div>

      <div className="flex-1 px-4 pb-24 overflow-y-auto space-y-3 mt-3">
        {results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20" style={{ color: "#9ca3af" }}>
            <i className="fa-solid fa-triangle-exclamation text-4xl mb-3"></i>
            <p className="text-sm">{t("search.noResults")}</p>
          </div>
        ) : (
          results.map((item, index) => (
            <div key={`${item.medicine_id}-${item.pharmacy_id}-${index}`}
              onClick={() => onSelect(item)}
              className="rounded-2xl border p-4 cursor-pointer transition-all hover:shadow-sm active:scale-[0.99]"
              style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1 min-w-0 mr-3">
                  <h4 className="font-bold text-base truncate" style={{ color: C.dark }}>{item.brand_name}</h4>
                  <p className="text-xs mt-0.5 truncate" style={{ color: "#6b7280" }}>
                    {item.generic_name}{item.dosage ? ` (${item.dosage})` : ""}
                  </p>
                </div>
                <span className="text-sm font-bold whitespace-nowrap shrink-0" style={{ color: C.primary }}>
                  {item.price.toFixed(2)} {t("search.birr")}
                </span>
              </div>
              <div className="flex items-center justify-between mt-2 pt-2.5 border-t" style={{ borderColor: "#f3f4f6" }}>
                <span className="flex items-center gap-1.5 text-xs min-w-0" style={{ color: "#6b7280" }}>
                  <i className="fa-solid fa-hospital shrink-0" style={{ color: C.primary }}></i>
                  <span className="truncate">{item.pharmacy_name.split(" (")[0]}</span>
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ml-2" style={{ backgroundColor: C.mint, color: C.primary }}>
                  {t("search.distance")}: {item.distance != null ? item.distance : "-"} {t("search.km")}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 h-16 border-t flex items-center justify-around px-4 z-50" style={{ backgroundColor: C.white, borderColor: "#e5e7eb" }}>
        <button onClick={onBack} className="flex flex-col items-center gap-0.5 transition-colors" style={{ color: "#9ca3af" }}>
          <i className="fa-solid fa-house text-lg"></i>
          <span className="text-[10px]">{t("nav.home")}</span>
        </button>
        <button className="flex flex-col items-center gap-0.5 transition-colors" style={{ color: C.primary }}>
          <i className="fa-solid fa-pills text-lg"></i>
          <span className="text-[10px]">{t("nav.results")}</span>
        </button>
        <button className="flex flex-col items-center gap-0.5 transition-colors" style={{ color: "#9ca3af" }}>
          <i className="fa-solid fa-user text-lg"></i>
          <span className="text-[10px]">{t("nav.detail")}</span>
        </button>
      </nav>
    </div>
  );
}