"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AuthProvider } from "./auth";

interface ToastMessage {
  id: number;
  jenis: "sukses" | "galat" | "info";
  pesan: string;
}

interface UiContextValue {
  darkMode: boolean;
  toggleDarkMode: () => void;
  pushToast: (jenis: ToastMessage["jenis"], pesan: string) => void;
  isOnline: boolean;
}

const UiContext = createContext<UiContextValue | null>(null);

export function useUi(): UiContextValue {
  const ctx = useContext(UiContext);
  if (!ctx) {
    throw new Error("useUi harus dipanggil di dalam AppProviders.");
  }
  return ctx;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [darkMode, setDarkMode] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const pushToast = useCallback((jenis: ToastMessage["jenis"], pesan: string) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, jenis, pesan }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <UiContext.Provider value={{ darkMode, toggleDarkMode, pushToast, isOnline }}>
          {children}
          {toasts.length > 0 && (
            <div
              aria-live="polite"
              className="fixed bottom-4 right-4 z-[9999] flex max-w-sm flex-col gap-2"
            >
              {toasts.map((toast) => (
                <div
                  key={toast.id}
                  className={`rounded-[12px] border px-4 py-3 text-sm font-medium shadow-lg ${
                    toast.jenis === "sukses"
                      ? "border-[#111111] bg-[#C6F432] text-[#111111]"
                      : toast.jenis === "galat"
                        ? "border-[#9E2226] bg-[#E5484D] text-white"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  {toast.pesan}
                </div>
              ))}
            </div>
          )}
        </UiContext.Provider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
