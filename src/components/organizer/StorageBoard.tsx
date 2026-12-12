"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, FileText, Folder, HardDrive, Loader2 } from "lucide-react";
import { useTranslation } from "@/context/LanguageContext";
import { PICKED_STORAGE_KEY } from "@/lib/files/browserScan";
import { formatBytes } from "@/lib/utils";
import type { FileCategory } from "@/lib/system/organize";
import type { StorageReport } from "@/lib/files/storage";

const COLORS: Record<FileCategory, string> = {
  documents: "bg-teal-600",
  images: "bg-teal-400",
  videos: "bg-slate-500",
  audio: "bg-emerald-400",
  archives: "bg-slate-700",
  installers: "bg-slate-800",
  shortcuts: "bg-slate-300",
  other: "bg-slate-200",
};

function formatSize(size: number): string {
  const tb = 1024 ** 4;
  if (size >= tb) return `${(size / tb).toFixed(1)} TB`;
  return formatBytes(size);
}

function ActivityLine({ days }: { days: number[] }) {
  const max = Math.max(1, ...days);
  const width = 320;
  const height = 96;
  const points = days
    .map((value, index) => {
      const x = (index / Math.max(1, days.length - 1)) * width;
      const y = height - 10 - (value / max) * (height - 24);
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-28 w-full">
      <polyline fill="none" stroke="#0f766e" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  );
}

export function StorageBoard() {
  const { t } = useTranslation();
  const [report, setReport] = useState<StorageReport | null>(null);
  const [error, setError] = useState("");
  const [hosted, setHosted] = useState(false);

  useEffect(() => {
    let cancel = false;
    fetch("/api/runtime")
      .then((res) => res.json())
      .then((mode) => {
        if (cancel) return;
        if (mode.hosted) {
          setHosted(true);
          const saved = sessionStorage.getItem(PICKED_STORAGE_KEY);
          if (!saved) return;
          setReport(JSON.parse(saved) as StorageReport);
          return;
        }
        return fetch("/api/files/storage")
          .then((res) => res.json())
          .then((data) => {
            if (!data.success) throw new Error(data.error || "Storage failed");
            if (!cancel) setReport(data.report as StorageReport);
          });
      })
      .catch((e) => {
        if (!cancel) setError(e instanceof Error ? e.message : "Storage failed");
      });
    return () => {
      cancel = true;
    };
  }, []);

  const ratio = report && report.total > 0 ? report.free / report.total : null;
  const status =
    ratio === null ? t("storage.unknown") : ratio >= 0.25 ? t("storage.comfortable") : ratio >= 0.1 ? t("storage.tight") : t("storage.full");
  const percent = report && report.total > 0 ? Math.round((report.used / report.total) * 100) : 0;
  const categoryTotal = report?.categories.reduce((sum, item) => sum + item.bytes, 0) ?? 0;

  function ago(ms: number) {
    const minutes = Math.floor(ms / 60000);
    if (minutes < 1) return t("storage.justNow");
    if (minutes < 60) return t("storage.minutes", { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return t("storage.hours", { count: hours });
    return t("storage.daysAgo", { count: Math.floor(hours / 24) });
  }

  const alerts = report
    ? [
        report.copies.count > 0
          ? { title: t("storage.copies"), detail: `${report.copies.count} · ${formatSize(report.copies.bytes)}`, href: "/#suggestions", action: t("storage.review") }
          : null,
        report.oldInstallers.count > 0
          ? { title: t("storage.oldInstallers"), detail: `${report.oldInstallers.count} · ${formatSize(report.oldInstallers.bytes)}`, href: "/#suggestions", action: t("storage.review") }
          : null,
        report.oldArchives.count > 0
          ? { title: t("storage.oldArchives"), detail: `${report.oldArchives.count} · ${formatSize(report.oldArchives.bytes)}`, href: "/#suggestions", action: t("storage.review") }
          : null,
      ].filter((item): item is { title: string; detail: string; href: string; action: string } => Boolean(item)).slice(0, 2)
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-24">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:justify-between">
        <div className="lg:max-w-xs lg:pt-2">
          <h1 className="text-2xl font-bold text-slate-900">{t("storage.title")}</h1>
          <p className="mt-1 text-sm leading-6 text-slate-500">{t("storage.subtitle")}</p>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label={t("storage.status")} value={report ? status : "—"} badge={report?.diskKnown ? t("storage.live") : ""} />
          <Stat label={t("storage.today")} value={report ? String(report.changedToday) : "—"} unit={t("storage.todayUnit")} />
          <Stat label={t("storage.seen")} value={report ? String(report.seen) : "—"} unit={t("storage.seenUnit")} />
          <Stat
            label={t("storage.used")}
            value={report ? formatSize(report.diskKnown ? report.used : report.used) : "—"}
            unit={report?.diskKnown ? `${t("storage.of")} ${formatSize(report.total)}` : report ? t("hosted.folderOnly") : ""}
            percent={report?.diskKnown ? percent : undefined}
          />
        </div>
      </div>

      {!report && !error && !hosted && (
        <p className="mt-8 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("storage.loading")}
        </p>
      )}
      {!report && hosted && <p className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">{t("hosted.storageEmpty")}</p>}
      {error && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {report && (
        <>
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-5">
            <section className="glass-card p-5 lg:col-span-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{t("storage.distribution")}</h2>
                <HardDrive className="h-4 w-4 text-teal-600" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {report.categories.slice(0, 6).map((item) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-600 ring-1 ring-slate-100">
                    <FileText className="h-3.5 w-3.5" />
                    {t(`cat.${item.id}`)}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-100">
                {report.categories.map((item) => (
                  <span
                    key={item.id}
                    className={COLORS[item.id]}
                    style={{ width: `${categoryTotal ? Math.max(2, (item.bytes / categoryTotal) * 100) : 0}%` }}
                  />
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                {report.categories.slice(0, 3).map((item) => (
                  <span key={item.id}>
                    {t(`cat.${item.id}`)} · {formatSize(item.bytes)}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-400">{hosted ? t("hosted.storageNote") : t("storage.distributionNote")}</p>
              {report.partial && <p className="mt-1 text-xs text-amber-700">{t("storage.partial")}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/#organize" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700">
                  {t("storage.optimize")}
                </Link>
                <Link href="/#suggestions" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">
                  {t("storage.free")}
                </Link>
              </div>
            </section>

            <section className="glass-card p-5 lg:col-span-2">
              <h2 className="text-base font-semibold text-slate-900">{t("storage.activity")}</h2>
              <p className="mt-1 text-xs text-slate-400">{t("storage.activityNote")}</p>
              <ActivityLine days={report.days} />
              {report.recent.length === 0 ? (
                <p className="text-sm text-slate-500">{t("storage.noRecent")}</p>
              ) : (
                <ul className="mt-2 space-y-3">
                  {report.recent.map((file) => (
                    <li key={`${file.root}-${file.name}-${file.ageMs}`} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800">{file.name}</p>
                        <p className="text-xs text-slate-400">{t(`home.${file.root}`)} · {formatSize(file.bytes)}</p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">{ago(file.ageMs)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-5">
            <section className="glass-card p-5 lg:col-span-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{t("storage.folders")}</h2>
                <Folder className="h-4 w-4 text-teal-600" />
              </div>
              {report.folders.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">{t("storage.emptyFolders")}</p>
              ) : (
                <table className="mt-4 w-full text-sm">
                  <thead className="text-xs text-slate-400">
                    <tr>
                      <th className="pb-2 text-start font-medium">{t("storage.name")}</th>
                      <th className="pb-2 text-start font-medium">{t("storage.size")}</th>
                      <th className="pb-2 text-start font-medium">{t("storage.lastUsed")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.folders.map((folder) => (
                      <tr key={`${folder.root}-${folder.name}`} className="border-t border-slate-100">
                        <td className="py-3 pe-3">
                          <span className="font-medium text-slate-800">{folder.name}</span>
                          <span className="mt-0.5 block text-xs text-slate-400">{t(`home.${folder.root}`)}</span>
                        </td>
                        <td className="py-3 pe-3 text-slate-600">
                          {folder.partial ? `${t("storage.atLeast")} ` : ""}
                          {formatSize(folder.bytes)}
                        </td>
                        <td className="py-3 text-slate-500">{t("storage.daysAgo", { count: folder.ageDays })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="glass-card p-5 lg:col-span-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{t("storage.alerts")}</h2>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              {alerts.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">{t("storage.noAlerts")}</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {alerts.map((alert) => (
                    <li key={alert.title} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{alert.title}</p>
                        <p className="text-xs text-slate-500">{alert.detail}</p>
                      </div>
                      <Link href={alert.href} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                        {alert.action}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, unit, badge, percent }: { label: string; value: string; unit?: string; badge?: string; percent?: number }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-400">{label}</p>
        {badge ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">{badge}</span> : null}
      </div>
      <p className="mt-2 text-lg font-semibold text-slate-900">{value}</p>
      {unit ? <p className="text-xs text-slate-400">{unit}</p> : null}
      {typeof percent === "number" ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <span className="block h-full rounded-full bg-teal-600" style={{ width: `${percent}%` }} />
        </div>
      ) : null}
    </div>
  );
}
