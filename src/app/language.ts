"use client";

import { useEffect, useSyncExternalStore } from "react";

export type Language = "id" | "en";
export const translate = (language: Language) => (indonesian: string, english: string) =>
  language === "en" ? english : indonesian;

const preferenceKey = "rekacitra-language";
const preferenceEvent = "rekacitra-language-change";
let current: Language | undefined;

function getLanguage(): Language {
  if (current) return current;
  try {
    return localStorage.getItem(preferenceKey) === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(preferenceEvent, callback);
  return () => window.removeEventListener(preferenceEvent, callback);
}

const defaultLanguage = (): Language => "id";

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, getLanguage, defaultLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = translate(language)(
      "RekaCitra · Hilangkan awan dari citra satelitmu",
      "RekaCitra · Remove clouds from your satellite images",
    );
  }, [language]);

  function toggleLanguage() {
    current = getLanguage() === "id" ? "en" : "id";
    try {
      localStorage.setItem(preferenceKey, current);
    } catch {
      // The toggle also works for this session when storage is unavailable.
    }
    window.dispatchEvent(new Event(preferenceEvent));
  }

  return { language, toggleLanguage };
}
