import axios from "axios";
import { Capacitor } from "@capacitor/core";

// IP of the machine running the backend (port 5000).
// Update this if your PC's Wi-Fi IP changes (run: ipconfig)
const NATIVE_API_HOST = "192.168.100.94";

export const API_ORIGIN =
  Capacitor.isNativePlatform()
    ? `http://${NATIVE_API_HOST}:5000`
    : `http://${window.location.hostname || "localhost"}:5000`;

const api = axios.create({
  baseURL: `${API_ORIGIN}/api`
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem("token")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new CustomEvent("auth:expired"));
    }
    return Promise.reject(err);
  }
);

export default api;
