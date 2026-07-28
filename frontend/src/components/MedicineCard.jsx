import { useTranslation } from "react-i18next";

export default function MedicineCard({ medicine }) {
  const { t } = useTranslation();
  return (
    <div className="bg-slate-900 rounded-xl p-5 border border-slate-700">
      <h2 className="text-xl font-bold text-green-400">{medicine.name}</h2>
      <p>{t("search.filters")}: {medicine.category}</p>
      <p>{t("medicine.price")}: {medicine.price} {t("search.birr")}</p>
    </div>
  );
}