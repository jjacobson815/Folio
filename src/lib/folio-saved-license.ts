import { useSyncExternalStore } from "react";
import { LICENSE_STORAGE_KEY } from "./folio-license-client";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function hasSavedLicense(): boolean {
  try { return Boolean(localStorage.getItem(LICENSE_STORAGE_KEY)); } catch { return false; }
}

/** The browser reports storage changes only to other tabs, so the dialog announces its own. */
export function savedLicenseChanged() {
  listeners.forEach(listener => listener());
}

/** Whether a key was remembered here. It only words a label: every download still verifies the key. */
export function useSavedLicense(): boolean {
  return useSyncExternalStore(subscribe, hasSavedLicense, () => false);
}
