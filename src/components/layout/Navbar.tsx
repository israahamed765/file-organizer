"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, FolderInput, HardDrive } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { useTranslation } from "@/context/LanguageContext";

export function Navbar() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const onStorage = pathname === "/storage";
  const [hosted, setHosted] = useState(false);

  useEffect(() => {
    let cancel = false;
    fetch("/api/runtime")
      .then((res) => res.json())
      .then((data) => {
        if (!cancel && data.hosted) setHosted(true);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <BrandLogo compact />
        <div className="flex items-center gap-3">
          <Link
            href={onStorage ? "/" : "/storage"}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            {onStorage ? <FolderInput className="h-3.5 w-3.5" /> : <HardDrive className="h-3.5 w-3.5" />}
            {onStorage ? t("nav.files") : t("nav.storage")}
          </Link>
          {hosted && (
            <a
              href="https://github.com/israahamed765/file-organizer/releases/latest/download/File-Organizer-Setup.exe"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t("nav.download")}
            </a>
          )}
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
