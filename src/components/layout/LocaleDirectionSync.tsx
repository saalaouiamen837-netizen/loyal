"use client";

import { useEffect } from "react";
import type { Locale } from "@/i18n/config";

export function LocaleDirectionSync({
  locale,
  dir,
}: {
  locale: Locale;
  dir: "rtl" | "ltr";
}) {
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  return null;
}
