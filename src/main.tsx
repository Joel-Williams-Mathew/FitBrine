import "@fontsource-variable/inter";
import "@fontsource/orbitron/500.css";
import "@fontsource/orbitron/600.css";
import "@fontsource/orbitron/700.css";
import "@fontsource/orbitron/800.css";
import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { HunterProvider } from "@/context/HunterContext";
import { ToastProvider } from "@/context/ToastContext";

const container = document.getElementById("root");
if (!container) throw new Error("Root container #root was not found.");

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <HunterProvider>
          <App />
        </HunterProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
