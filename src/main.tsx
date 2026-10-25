import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "./index.css";
import App from "./App";
import { initInstallPrompt } from "./lib/pwa";
import { useStore } from "./store";

initInstallPrompt();

// The offline-capable service worker only exists in production builds.
if (import.meta.env.PROD) {
  void import("virtual:pwa-register").then(({ registerSW }) => {
    const updateSW = registerSW({
      onNeedRefresh() {
        useStore.getState().notify("A new version of Kanso is ready.", {
          label: "Reload",
          run: () => void updateSW(true),
        });
      },
      onOfflineReady() {
        useStore.getState().notify("Kanso is ready to work offline.");
      },
    });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
