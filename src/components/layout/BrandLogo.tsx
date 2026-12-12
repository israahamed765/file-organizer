"use client";

import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/context/LanguageContext";

interface BrandLogoProps {
  href?: string;
  className?: string;
  showText?: boolean;
  compact?: boolean;
}

export function BrandLogo({ href = "/", className, showText = true, compact = false }: BrandLogoProps) {
  const { t } = useTranslation();
  const content = (
    <span className={cn("flex items-center gap-2.5 min-w-0", className)}>
      <Image
        src="/logo-governance.png"
        alt={t("brand.name")}
        width={compact ? 56 : 64}
        height={compact ? 56 : 64}
        className={cn("object-contain shrink-0", compact ? "h-14 w-14" : "h-16 w-16")}
        priority
      />
      {showText && (
        <span className="min-w-0 leading-tight">
          <span className={cn("block truncate font-bold tracking-tight text-slate-900", compact ? "text-lg" : "text-base")}>
            {t("brand.name")}
          </span>
          {!compact && (
            <span className="hidden text-[11px] text-slate-500 sm:block">{t("brand.tag")}</span>
          )}
        </span>
      )}
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} className="shrink-0 hover:opacity-90 transition-opacity">
      {content}
    </Link>
  );
}
