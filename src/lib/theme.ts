// The visitor's light/dark choice, shared by every shop page and remembered on this device.
// Each page mounts its own shell, so the choice cannot live in a page's own state.
import { useEffect, useSyncExternalStore } from "react";
const KEY = "dokon-theme";
let choice: boolean | null | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
function read() {
  if (choice === undefined) {
    try {
      const saved = localStorage.getItem(KEY);
      choice = saved === null ? null : saved === "dark";
    } catch {
      choice = null;
    }
  }
  return choice;
}
export function setTheme(dark: boolean) {
  choice = dark;
  try {
    localStorage.setItem(KEY, dark ? "dark" : "light");
  } catch {
    /* storage is optional */
  }
  listeners.forEach((listener) => listener());
}
/** Dark when the visitor chose it on this device; otherwise the value saved in shop settings. */
export function useTheme(saved: boolean | undefined) {
  const chosen = useSyncExternalStore(subscribe, read, () => null);
  const dark = chosen ?? saved ?? false;
  // Dialogs and menus render outside the shell, so the page root carries the theme too.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  return dark;
}
