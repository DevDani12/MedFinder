import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

export default function useKeepInDomain(prefix, fallback) {
  const navigate = useNavigate();
  const cfg = useRef({ prefix, fallback });
  cfg.current = { prefix, fallback };

  useEffect(() => {
    function onPopState() {
      const { prefix, fallback } = cfg.current;
      const path = window.location.pathname;
      if (!path.startsWith(prefix)) {
        window.history.replaceState(null, "", fallback);
        navigate(fallback, { replace: true });
      }
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [navigate]);
}