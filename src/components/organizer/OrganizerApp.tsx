"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Download, FileText, FolderInput, Image as ImageIcon, LayoutGrid, Loader2, Monitor, Music, Recycle, ScanSearch, Shield, Trash2, Video, Zap } from "lucide-react";
import { ComputerChat } from "@/components/organizer/ComputerChat";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/LanguageContext";
import { binPicked, browserCanWrite, isPickerCancel, organizePicked, pickAndScan, purgePicked, restorePicked } from "@/lib/files/browserScan";
import { downloadLooseMoves, downloadWindowsMove } from "@/lib/files/windowsMove";
import { cn, formatBytes } from "@/lib/utils";
import type { Advice, FileSuggestion, OrganizePreview, ProtectReport, RecycleEntry, ScanResult } from "@/types/organizer";

const FOLDERS = ["desktop", "downloads", "documents", "pictures", "videos", "music"] as const;

const FOLDER_ICONS = {
  desktop: Monitor,
  downloads: Download,
  documents: FileText,
  pictures: ImageIcon,
  videos: Video,
  music: Music,
} as const;

type Filter = "all" | Advice;

export function OrganizerApp() {
  const { t, locale } = useTranslation();
  const [targets, setTargets] = useState<string[]>(["desktop", "downloads"]);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<"organize" | "delete" | "quick" | null>(null);
  const [purgeId, setPurgeId] = useState<string | null>(null);
  const [recycle, setRecycle] = useState<RecycleEntry[]>([]);
  const [protecting, setProtecting] = useState(false);
  const [report, setReport] = useState<ProtectReport | null>(null);
  const [defender, setDefender] = useState<{ realtime: boolean | null; quickScanAge: number | null } | null>(null);
  const [place, setPlace] = useState<"unknown" | "hosted" | "windows">("unknown");
  const [scriptCommand, setScriptCommand] = useState("");
  const hosted = place === "hosted";

  const loadRecycle = useCallback(async () => {
    const res = await fetch("/api/files/recycle");
    const data = await res.json();
    if (data.success) setRecycle(data.items);
  }, []);

  useEffect(() => {
    let cancel = false;
    fetch("/api/runtime")
      .then((res) => res.json())
      .then((data) => {
        if (cancel) return;
        setPlace(data.hosted ? "hosted" : "windows");
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (place !== "windows") return;
    loadRecycle().catch(() => setRecycle([]));
    fetch("/api/files/protect")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setDefender({ realtime: data.realtime ?? null, quickScanAge: data.quickScanAge ?? null });
      })
      .catch(() => setDefender(null));
  }, [place, loadRecycle]);

  const visible = useMemo(() => {
    if (!scan) return [];
    if (filter === "all") return scan.suggestions;
    return scan.suggestions.filter((item) => item.advice === filter);
  }, [scan, filter]);

  const plans = scan?.plans.filter((plan) => plan.moves > 0) ?? [];
  const totalMoves = plans.reduce((sum, plan) => sum + plan.moves, 0);
  const realtime = report?.realtime ?? defender?.realtime ?? null;
  const quickAge = report?.quickScanAge ?? defender?.quickScanAge ?? null;
  const chatStatus = useMemo(() => {
    if (realtime === null) return "";
    if (realtime === false) return t("chat.deviceOff");
    const base = quickAge !== null ? t("chat.device", { days: quickAge }) : t("protect.badgeOn");
    if (!report) return base;
    const extra = report.suspicious.length ? t("protect.suspicious", { count: report.suspicious.length }) : t("chat.noSuspicious");
    return `${base} ${extra}`;
  }, [quickAge, realtime, report, t]);

  function toggleTarget(id: string) {
    setTargets((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleFile(path: string) {
    setSelected((current) => (current.includes(path) ? current.filter((item) => item !== path) : [...current, path]));
  }

  async function runQuick() {
    setBusy(true);
    setError("");
    if (hosted) {
      setNotice(t("hosted.quick"));
      setConfirm(null);
      setBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/files/quick-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Quick scan failed");
      setNotice(t("protect.quickStarted"));
      setConfirm(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Quick scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function runProtect() {
    setProtecting(true);
    setError("");
    if (hosted) {
      const suspicious = scan?.inventory?.doubleExtensions ?? [];
      setReport({
        defenderAvailable: false,
        realtime: null,
        antivirus: null,
        quickScanAge: null,
        threats: null,
        suspicious: suspicious.map((item) => ({ name: item.name, root: item.root, ageDays: item.ageDays })),
        scannedFiles: scan?.scannedFiles ?? 0,
        startup: null,
        tempBytes: null,
      });
      setNotice(t("hosted.protect"));
      setProtecting(false);
      return;
    }
    try {
      const res = await fetch("/api/files/protect", { method: "POST" });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Protect scan failed");
      setReport(data.report as ProtectReport);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Protect scan failed");
    } finally {
      setProtecting(false);
    }
  }

  async function runScan() {
    setScanning(true);
    setError("");
    setNotice("");
    setScriptCommand("");
    setConfirm(null);
    try {
      if (hosted) {
        const picked = await pickAndScan();
        setScan(picked.scan);
        setRecycle(picked.recycle);
        setSelected(picked.scan.suggestions.filter((item) => item.advice === "delete").map((item) => item.virtualPath));
        setFilter("all");
        setNotice(t("hosted.picked", { name: picked.folder, count: picked.scan.scannedFiles }));
        return;
      }
      const res = await fetch("/api/files/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targets }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Scan failed");
      const result = data as ScanResult & { success: boolean };
      setScan(result);
      setSelected(result.suggestions.filter((item) => item.advice === "delete").map((item) => item.virtualPath));
      setFilter("all");
    } catch (e) {
      if (!isPickerCancel(e)) setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  }

  async function runOrganize() {
    setBusy(true);
    setError("");
    try {
      if (hosted) {
        if (!browserCanWrite()) {
          const result = downloadLooseMoves();
          setScriptCommand(result.count ? result.command : "");
          setNotice(result.count ? t("hosted.script", { count: result.count }) : t("hosted.nothing"));
          setConfirm(null);
          return;
        }
        const result = await organizePicked();
        setNotice(`${t("hosted.moved", { count: result.moved })}${result.failed ? ` · ${t("organize.failed", { count: result.failed })}` : ""}`);
        setConfirm(null);
        setScan(null);
        setSelected([]);
        return;
      }
      const res = await fetch("/api/files/organize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targets: plans.map((plan) => plan.target), confirmed: true }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Organize failed");
      setNotice(`${t("organize.done", { count: data.moved })}${data.failed ? ` · ${t("organize.failed", { count: data.failed })}` : ""}. ${t("suggest.rescan")}`);
      setConfirm(null);
      setScan(null);
      setSelected([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Organize failed");
    } finally {
      setBusy(false);
    }
  }

  async function runDelete() {
    setBusy(true);
    setError("");
    try {
      if (hosted) {
        if (!browserCanWrite()) {
          const result = downloadWindowsMove(
            selected.map((path) => ({
              from: path.includes("/") ? path.slice(path.indexOf("/") + 1) : path,
              folder: "سلة_التطبيق",
            }))
          );
          setScriptCommand(result.count ? result.command : "");
          setNotice(result.count ? t("hosted.script", { count: result.count }) : t("hosted.nothing"));
          setConfirm(null);
          return;
        }
        const result = await binPicked(selected);
        setRecycle(result.items);
        setNotice(`${t("hosted.binned", { count: result.moved })}${result.failed ? ` · ${t("suggest.failed", { count: result.failed })}` : ""}`);
        setConfirm(null);
        setScan((current) =>
          current
            ? { ...current, suggestions: current.suggestions.filter((item) => !selected.includes(item.virtualPath)) }
            : current
        );
        setSelected([]);
        return;
      }
      const res = await fetch("/api/files/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: selected, confirmed: true }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Delete failed");
      const failedCount = Array.isArray(data.failed) ? data.failed.length : 0;
      setNotice(`${t("suggest.done", { count: data.moved })}${failedCount ? ` · ${t("suggest.failed", { count: failedCount })}` : ""}`);
      setConfirm(null);
      setScan((current) =>
        current
          ? { ...current, suggestions: current.suggestions.filter((item) => !selected.includes(item.virtualPath)) }
          : current
      );
      setSelected([]);
      await loadRecycle();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function recycleAction(action: "restore" | "purge", id: string) {
    setBusy(true);
    setError("");
    try {
      if (hosted) {
        if (!browserCanWrite()) {
          setError(t("hosted.readOnly"));
          return;
        }
        const items = action === "restore" ? await restorePicked(id) : await purgePicked(id);
        setRecycle(items);
        setPurgeId(null);
        return;
      }
      const res = await fetch("/api/files/recycle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id, confirmed: true }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Recycle failed");
      setPurgeId(null);
      await loadRecycle();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recycle failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-24">
      {realtime !== null && (
        <div className="mb-3 flex">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1",
              realtime ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : "bg-amber-50 text-amber-800 ring-amber-100"
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", realtime ? "bg-emerald-500" : "bg-amber-500")} />
            {realtime ? t("protect.badgeOn") : t("protect.badgeOff")}
          </span>
        </div>
      )}

      <section className="glass-card p-6 text-center">
        <h2 className="text-lg font-semibold text-slate-900">{t("home.folders")}</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {FOLDERS.map((id) => {
            const on = targets.includes(id);
            const Icon = FOLDER_ICONS[id];
            const count = scan?.folderCounts?.[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleTarget(id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  on ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t(`home.${id}`)}
                {on && typeof count === "number" && (
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">{t("home.count", { count })}</span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mx-auto mt-3 max-w-2xl text-xs leading-6 text-slate-500">{hosted ? t("hosted.note") : t("home.note")}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Button className="bg-teal-600 text-white shadow-none hover:bg-teal-700" onClick={runScan} disabled={scanning || protecting || targets.length === 0 || place === "unknown"}>
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
            {scanning ? t("home.scanning") : t("home.scan")}
          </Button>
          <Button variant="outline" className="bg-white" onClick={runProtect} disabled={protecting || scanning}>
            {protecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
            {protecting ? t("protect.scanning") : t("protect.scan")}
          </Button>
          {confirm !== "quick" && (
            <Button variant="outline" className="bg-white" onClick={() => setConfirm("quick")} disabled={busy || protecting || scanning}>
              <Zap className="h-4 w-4" />
              {t("protect.quick")}
            </Button>
          )}
        </div>
        {confirm === "quick" && (
          <ConfirmBar
            text={t("protect.quickConfirm")}
            yes={t("protect.quickYes")}
            cancel={t("organize.cancel")}
            busy={busy}
            onYes={runQuick}
            onCancel={() => setConfirm(null)}
          />
        )}
        {report && <ProtectSummary report={report} t={t} />}
        {scan?.truncated && <p className="mt-3 text-sm text-amber-700">{t("home.truncated")}</p>}
      </section>

      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && (
        <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <p>{notice}</p>
          {scriptCommand && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code dir="ltr" className="max-w-full overflow-x-auto rounded bg-white px-2 py-1 text-xs text-slate-700">
                {scriptCommand}
              </code>
              <button
                type="button"
                className="rounded-lg bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-emerald-200"
                onClick={() => navigator.clipboard.writeText(scriptCommand)}
              >
                {t("hosted.copy")}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
      <section id="organize" className="glass-card p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">{t("organize.title")}</h2>
          <FolderInput className="h-4 w-4 text-teal-600" />
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-500">{t("organize.hint")}</p>
        {totalMoves === 0 && <QuietState icon="sort" text={scan ? t("organize.tidy") : t("organize.empty")} />}
        {plans.map((plan) => (
          <PlanBlock key={plan.target} plan={plan} label={t(`home.${plan.target}`)} t={t} />
        ))}
        {totalMoves > 0 && confirm !== "organize" && (
          <Button className="mt-4" onClick={() => setConfirm("organize")} disabled={busy}>
            {t("organize.run")}
          </Button>
        )}
        {confirm === "organize" && (
          <ConfirmBar
            text={t("organize.confirm")}
            yes={t("organize.yes")}
            cancel={t("organize.cancel")}
            busy={busy}
            onYes={runOrganize}
            onCancel={() => setConfirm(null)}
          />
        )}
      </section>

      <section id="suggestions" className="glass-card p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">{t("suggest.title")}</h2>
          <Trash2 className="h-4 w-4 text-rose-500" />
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-500">{t("suggest.hint")}</p>

        {scan && (
          <div className="mt-4 flex flex-wrap gap-2">
            {(["all", "delete", "review", "keep"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium",
                  filter === item ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
                )}
              >
                {t(item === "all" ? "suggest.all" : `suggest.${item}`)}
              </button>
            ))}
            <span className="px-2 py-1.5 text-xs text-slate-500">{t("suggest.selected", { count: selected.length })}</span>
          </div>
        )}

        {!scan || visible.length === 0 ? (
          <QuietState icon="trash" text={!scan || filter === "all" ? (scan ? t("suggest.tidy") : t("suggest.empty")) : t("suggest.empty")} />
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {visible.map((item) => (
              <SuggestionRow
                key={item.virtualPath}
                item={item}
                checked={selected.includes(item.virtualPath)}
                onToggle={() => toggleFile(item.virtualPath)}
                folder={t(`home.${item.root}`)}
                kind={t(`kind.${item.kind}`)}
                advice={t(`suggest.${item.advice}`)}
                reason={locale === "ar" ? item.reasonAr : item.reasonEn}
                age={t("suggest.age", { days: item.ageDays })}
              />
            ))}
          </ul>
        )}

        {selected.length > 0 && confirm !== "delete" && (
          <Button variant="destructive" className="mt-4" onClick={() => setConfirm("delete")} disabled={busy}>
            {t("suggest.toBin")}
          </Button>
        )}
        {confirm === "delete" && (
          <ConfirmBar
            text={t("suggest.confirm", { count: selected.length })}
            yes={t("suggest.yes")}
            cancel={t("suggest.cancel")}
            busy={busy}
            danger
            onYes={runDelete}
            onCancel={() => setConfirm(null)}
          />
        )}
      </section>
      </div>

      <ComputerChat scan={scan} status={chatStatus} />

      <section id="recycle" className="mt-4 glass-card p-5">
        <div className="flex items-start gap-3">
          <Recycle className="mt-0.5 h-5 w-5 text-slate-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t("recycle.title")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">{t("recycle.hint")}</p>
          </div>
        </div>
        {recycle.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">{t("recycle.empty")}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {recycle.map((item) => (
              <li key={item.id} className="rounded-xl bg-slate-50 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatBytes(item.size)} · {item.originalVirtualPath}
                      {item.daysLeft > 0 ? ` · ${t("recycle.wait", { days: item.daysLeft })}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => recycleAction("restore", item.id)}>
                      {t("recycle.restore")}
                    </Button>
                    {item.daysLeft === 0 && (
                      <Button size="sm" variant="destructive" disabled={busy} onClick={() => setPurgeId(item.id)}>
                        {t("recycle.purge")}
                      </Button>
                    )}
                  </div>
                </div>
                {purgeId === item.id && (
                  <ConfirmBar
                    text={t("recycle.confirmPurge")}
                    yes={t("recycle.yes")}
                    cancel={t("recycle.cancel")}
                    busy={busy}
                    danger
                    onYes={() => recycleAction("purge", item.id)}
                    onCancel={() => setPurgeId(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function QuietState({ icon, text }: { icon: "sort" | "trash"; text: string }) {
  return (
    <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-8 text-center">
      {icon === "sort" ? (
        <span className="relative mb-3 text-slate-300">
          <LayoutGrid className="h-8 w-8" />
          <Check className="absolute -bottom-1 -end-1 h-4 w-4 rounded-full bg-emerald-50 text-emerald-500" />
        </span>
      ) : (
        <Trash2 className="mb-3 h-8 w-8 text-slate-300" />
      )}
      <p className="max-w-xs text-sm leading-6 text-slate-500">{text}</p>
    </div>
  );
}

function ProtectSummary({
  report,
  t,
}: {
  report: ProtectReport;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  return (
    <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
      <p>
        {!report.defenderAvailable
          ? t("protect.unavailable")
          : report.realtime
            ? t("protect.realtimeOn")
            : t("protect.realtimeOff")}
      </p>
      {report.defenderAvailable && report.antivirus === false && <p>{t("protect.antivirusOff")}</p>}
      {report.quickScanAge !== null && <p>{t("protect.lastScan", { days: report.quickScanAge })}</p>}
      <p>
        {report.threats === null
          ? t("protect.threatsUnknown")
          : report.threats.length
            ? t("protect.threats", { count: report.threats.length })
            : t("protect.noThreats")}
      </p>
      {(report.threats ?? []).map((item) => (
        <p key={`${item.name}-${item.detectedAt}`} className="text-xs text-slate-500">
          • {item.name}
        </p>
      ))}
      <p>
        {report.suspicious.length
          ? t("protect.suspicious", { count: report.suspicious.length })
          : t("protect.noneSuspicious")}
      </p>
      {report.suspicious.map((item) => (
        <p key={`${item.root}-${item.name}`} className="text-xs text-slate-500">
          • {item.name} — {t(`home.${item.root}`)}
        </p>
      ))}
      <p>{report.startup === null ? t("protect.startupUnknown") : report.startup.length ? t("protect.startup") : t("protect.noStartup")}</p>
      {(report.startup ?? []).map((item) => (
        <p key={`${item.place}-${item.name}`} className="text-xs text-slate-500">
          • {item.name} — {t(`protect.startup${item.place === "user" ? "User" : item.place === "machine" ? "Machine" : "Folder"}`)}
        </p>
      ))}
      <p>{report.tempBytes === null ? t("protect.tempUnknown") : t("protect.temp", { size: formatBytes(report.tempBytes) })}</p>
      <p className="text-xs text-slate-500">{t("protect.note", { count: report.scannedFiles })}</p>
    </div>
  );
}

function PlanBlock({
  plan,
  label,
  t,
}: {
  plan: OrganizePreview;
  label: string;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  return (
    <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-sm font-medium text-slate-900">
        {label} · {t("organize.files", { count: plan.moves })}
      </p>
      <p className="mt-1 text-xs leading-6 text-slate-500">
        {plan.summary.map((item) => `${t(`cat.${item.category}`)} ${item.count}`).join(" · ")}
      </p>
      {plan.preview && plan.preview.length > 0 && (
        <div className="mt-2 text-xs leading-6 text-slate-600">
          <p>{t("organize.preview")}</p>
          {plan.preview.map((item) => (
            <p key={`${item.folder}-${item.name}`}>
              {item.name} → {item.folder}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function SuggestionRow({
  item,
  checked,
  onToggle,
  folder,
  kind,
  advice,
  reason,
  age,
}: {
  item: FileSuggestion;
  checked: boolean;
  onToggle: () => void;
  folder: string;
  kind: string;
  advice: string;
  reason: string;
  age: string;
}) {
  const tone =
    item.advice === "delete"
      ? "bg-rose-50 text-rose-700"
      : item.advice === "keep"
        ? "bg-emerald-50 text-emerald-700"
        : "bg-amber-50 text-amber-800";

  return (
    <li className="flex gap-3 py-3">
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 accent-teal-600"
        checked={checked}
        onChange={onToggle}
        aria-label={item.name}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", tone)}>{advice}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{kind}</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {folder} · {formatBytes(item.size)} · {age}
        </p>
        <p className="mt-1 text-sm leading-6 text-slate-600">{reason}</p>
      </div>
    </li>
  );
}

function ConfirmBar({
  text,
  yes,
  cancel,
  busy,
  danger,
  onYes,
  onCancel,
}: {
  text: string;
  yes: string;
  cancel: string;
  busy: boolean;
  danger?: boolean;
  onYes: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-sm text-slate-700">{text}</p>
      <Button size="sm" variant={danger ? "destructive" : "default"} disabled={busy} onClick={onYes}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {yes}
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
        {cancel}
      </Button>
    </div>
  );
}
