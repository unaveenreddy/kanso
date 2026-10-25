import { useSyncExternalStore } from "react";

/** Chrome's install prompt event; not in TypeScript's DOM types yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Call once at startup. Keeps the browser's install prompt so the app can offer it from a menu. */
export function initInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // stop the automatic mini-infobar; we offer it in the command palette
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

/** True while the browser is willing to install Kanso (not already installed, supported browser). */
export const useCanInstall = () =>
  useSyncExternalStore(subscribe, () => deferred !== null, () => false);

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const event = deferred;
  deferred = null;
  emit();
  await event.prompt();
  return (await event.userChoice).outcome === "accepted";
}

/** True when running as an installed app rather than in a browser tab. */
export const isStandalone = () =>
  typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches;
