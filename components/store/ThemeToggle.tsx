"use client";

import { useEffect, useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

function subscribe(onStoreChange: () => void): () => void {
  const observer = new MutationObserver(() => onStoreChange());
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function getSnapshot(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

const base =
  "flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:focus-visible:outline-steel-400";

const active = "bg-steel-700 text-white dark:bg-steel-400 dark:text-steel-950";

const idle =
  "text-zinc-500 hover:text-steel-700 dark:text-zinc-400 dark:hover:text-steel-300";

export function ThemeToggle() {
  // Reads the `data-theme` attribute the root layout's inline script set
  // before first paint, and re-renders whenever it changes. The server
  // snapshot avoids a hydration mismatch on the default light theme.
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // In development, React's Strict Mode remount resets <html> attributes to
  // the JSX defaults, dropping the theme the inline script applied. Restore a
  // saved choice. This is a no-op in production.
  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      document.documentElement.setAttribute("data-theme", stored);
    }
  }, []);

  function select(next: Theme) {
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex items-center rounded-md border border-zinc-300 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
    >
      <button
        type="button"
        onClick={() => select("light")}
        aria-label="Use light theme"
        aria-pressed={theme === "light"}
        className={`${base} ${theme === "light" ? active : idle}`}
      >
        <SunIcon />
      </button>
      <button
        type="button"
        onClick={() => select("dark")}
        aria-label="Use dark theme"
        aria-pressed={theme === "dark"}
        className={`${base} ${theme === "dark" ? active : idle}`}
      >
        <MoonIcon />
      </button>
    </div>
  );
}

function SunIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}
