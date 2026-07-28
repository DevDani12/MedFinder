import { useTranslation } from "react-i18next";

const LANGUAGES = [
  { code: "am", name: "አማርኛ", flag: "🇪🇹" },
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "om", name: "Afaan Oromo", flag: "🇪🇹" },
  { code: "ti", name: "ትግርኛ", flag: "🇪🇹" },
];

export default function LanguageSwitcher({ minimal = false }) {
  const { i18n } = useTranslation();

  if (minimal) {
    return (
      <select
        value={i18n.language}
        onChange={(e) => i18n.changeLanguage(e.target.value)}
        className="bg-slate-800 text-slate-300 border border-slate-700 text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:border-teal-400"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.flag} {l.name}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          onClick={() => i18n.changeLanguage(l.code)}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
            i18n.language === l.code
              ? "bg-teal-500 text-slate-950"
              : "text-slate-400 hover:text-white hover:bg-slate-800"
          }`}
        >
          {l.flag} {l.name}
        </button>
      ))}
    </div>
  );
}