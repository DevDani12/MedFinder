import { useTranslation } from "react-i18next";

export default function Navbar() {
  const { t } = useTranslation();
  return (
    <nav className="h-16 bg-slate-900 border-b border-slate-800 flex items-center px-8">
      <h1 className="text-2xl font-bold text-green-400">{t("app.title")}</h1>
    </nav>
  );
}