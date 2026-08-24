import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/axios";

const C = { primary: "#008E9B", dark: "#083F4D", mint: "#EDF6F7", white: "#FFFFFF" };

export default function NotificationBell({ dark = false }) {
  const { t } = useTranslation();
  const [count, setCount] = useState(0);

  async function fetchCount() {
    try {
      const res = await api.get("/notifications/unread");
      setCount(res.data.count || 0);
    } catch {
      setCount(0);
    }
  }

  useEffect(() => {
    fetchCount();
    const timer = setInterval(fetchCount, 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Link to="/notifications" title={t("notifications.title")}
      className="relative w-9 h-9 rounded-lg flex items-center justify-center transition-all hover:opacity-80"
      style={dark ? { backgroundColor: C.mint, color: C.primary } : { backgroundColor: C.mint, color: C.primary, border: "1px solid #e5e7eb" }}>
      <i className="fa-regular fa-bell"></i>
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
          style={{ backgroundColor: "#ef4444", color: "#fff", border: "2px solid #fff" }}>
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}