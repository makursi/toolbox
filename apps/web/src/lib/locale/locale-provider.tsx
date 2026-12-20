"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { DEFAULT_LOCALE, LOCALE_COOKIE, translate, type Locale, type Translate } from "./locale";

type LocaleContextValue = {
  locale: Locale;
  t: Translate;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  t: (value) => translate(DEFAULT_LOCALE, value),
  setLocale: () => {},
});

export function useLocale() {
  return useContext(LocaleContext);
}

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, setLanguage] = useState(initialLocale);
  const router = useRouter();
  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      t: (text) => translate(locale, text),
      setLocale(next) {
        if (next === locale) return;
        document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
        document.documentElement.lang = next;
        setLanguage(next);
        router.refresh();
      },
    }),
    [locale, router],
  );
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}
