import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import am from "./am.json";
import en from "./en.json";
import om from "./om.json";
import ti from "./ti.json";

i18n.use(initReactI18next).init({
  resources: { am: { translation: am }, en: { translation: en }, om: { translation: om }, ti: { translation: ti } },
  lng: "am",
  fallbackLng: "am",
  interpolation: { escapeValue: false },
});

export default i18n;