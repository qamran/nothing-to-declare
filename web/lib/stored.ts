import { useEffect, useState } from "react";

/**
 * A text that the browser keeps: `sessionStorage` until the tab closes, `localStorage` for
 * longer. Without storage, for example in some private windows, it lives as long as the page.
 */
export function useStored(kind: "sessionStorage" | "localStorage", name: string) {
  const [value, setValue] = useState("");
  useEffect(() => {
    try {
      setValue(window[kind].getItem(name) ?? "");
    } catch {
      // Storage is switched off.
    }
  }, [kind, name]);
  const store = (next: string) => {
    setValue(next);
    try {
      if (next) window[kind].setItem(name, next);
      else window[kind].removeItem(name);
    } catch {
      // Storage is switched off or full.
    }
  };
  return [value, store] as const;
}
