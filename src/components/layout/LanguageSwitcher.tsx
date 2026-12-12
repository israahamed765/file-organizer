"use client";

import { useTranslation } from "@/context/LanguageContext";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useTranslation();

  return (
    <div
      dir="ltr"
      title={t("common.language")}
      className={cn("flex items-center rounded-full bg-slate-100 p-0.5 text-xs font-medium", className)}
    >
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={cn("rounded-full px-3 py-1", locale === "en" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale("ar")}
        className={cn("rounded-full px-3 py-1", locale === "ar" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500")}
      >
        عربي
      </button>
    </div>
  );
}
