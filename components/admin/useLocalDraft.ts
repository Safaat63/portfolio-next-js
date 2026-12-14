"use client";

import { useCallback, useEffect, useState } from "react";

export function readDraft<T extends object>(key: string, initial: T, addedFields: (keyof T)[] = []): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const stored = JSON.parse(raw);
  for (const field of addedFields) {
    if (stored && stored[field] === undefined) stored[field] = initial[field];
  }
  if (!stored || !Object.entries(initial).every(([name, value]) =>
    typeof stored[name] === typeof value)) throw new Error("Invalid draft");
  return stored;
}

export function useLocalDraft(key: string, value: object, dirty: boolean) {
  const [status, setStatus] = useState("");
  const save = useCallback(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStatus("Saved locally · " + new Date().toLocaleTimeString());
      return true;
    } catch {
      setStatus("Local save failed. Save to the server or copy your work.");
      return false;
    }
  }, [key, value]);

  useEffect(() => {
    if (!dirty) return;
    setStatus("Saving locally…");
    const timer = window.setTimeout(save, 550);
    const flush = () => { if (document.hidden) save(); };
    const beforeLeave = (event: BeforeUnloadEvent) => {
      if (!save()) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", shortcut);
    window.addEventListener("beforeunload", beforeLeave);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", flush);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("beforeunload", beforeLeave);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [dirty, save]);

  return { save, status: dirty ? status : "" };
}
