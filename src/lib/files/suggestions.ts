import crypto from "crypto";
import { createReadStream } from "fs";
import fs from "fs/promises";
import path from "path";
import { classifyFile, ORGANIZER_DIR_NAMES, planOrganize, type FileCategory, type OrganizeTarget } from "@/lib/system/organize";
import { resolveVirtualPath } from "@/lib/system/sandbox";
import type { Advice, FileSuggestion, OrganizePreview, OrganizeTargetId, ScanFileBrief, ScanInventory, ScanResult, SuggestionKind } from "@/types/organizer";

const MAX_FILES = 1200;
const MAX_DEPTH = 2;
const MAX_PER_DIR = 800;

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "sandbox",
  "recycle-bin",
  "ai-decision-engine",
  "shots",
  ...ORGANIZER_DIR_NAMES,
  "$Recycle.Bin",
  "System Volume Information",
  "Windows",
  "Program Files",
  "Program Files (x86)",
  "AppData",
]);

const JUNK_EXT = new Set(["tmp", "temp", "crdownload", "part", "bak"]);
const SUSPICIOUS_EXT = new Set(["scr", "pif", "hta", "vbs", "jse", "wsf", "bat", "cmd", "ps1"]);
const DOUBLE_EXT = /\.(pdf|docx?|xlsx?|jpe?g|png|txt|mp4|zip)\.(exe|scr|js|bat|cmd|vbs|ps1|hta)$/i;

const PERSONAL = new Set<FileCategory>(["images", "documents", "videos", "audio"]);
const CODE_EXT = new Set(["ts", "tsx", "js", "jsx", "py", "java", "cs", "go", "rs", "php", "rb", "c", "cpp", "h"]);
const DEV_DIRS = new Set(["node_modules", ".venv", "venv", "build", "dist", "target", "__pycache__", ".next"]);
const SCRIPT_EXT = new Set(["exe", "msi", "ps1", "bat", "vbs", "cmd", "scr"]);

interface DevFolder {
  name: string;
  root: OrganizeTarget;
  ageDays: number;
  place: string;
  size: number;
  partial: boolean;
  unmeasured?: boolean;
}

interface SeenFile {
  absolute: string;
  virtualPath: string;
  name: string;
  root: OrganizeTarget;
  size: number;
  mtimeMs: number;
  category: FileCategory;
  ext: string;
}

function extOf(name: string): string {
  const base = name.toLowerCase();
  const i = base.lastIndexOf(".");
  return i >= 0 ? base.slice(i + 1) : "";
}

function adviceFor(file: SeenFile): { kind: SuggestionKind; advice: Advice; reasonAr: string; reasonEn: string } | null {
  const ageDays = Math.floor((Date.now() - file.mtimeMs) / 86_400_000);
  const inDownloads = file.root === "downloads" || file.root === "desktop";

  if (DOUBLE_EXT.test(file.name) || (SUSPICIOUS_EXT.has(file.ext) && inDownloads)) {
    return {
      kind: "suspicious",
      advice: "delete",
      reasonAr: "شكل الملف مشبوه (امتداد مزدوج أو سكربت في سطح المكتب أو التنزيلات). هذا مو فحص فيروسات.",
      reasonEn: "The file looks suspicious (double extension or a script on the Desktop or in Downloads). This is not a virus scan.",
    };
  }

  if (JUNK_EXT.has(file.ext) || file.name.startsWith("~$")) {
    return {
      kind: "junk",
      advice: "delete",
      reasonAr: "ملف مؤقت أو بقايا تحميل، غالباً غير ضروري.",
      reasonEn: "Temporary file or a leftover download. Usually unnecessary.",
    };
  }

  if (file.size === 0 && file.name.toLowerCase() !== "desktop.ini") {
    return {
      kind: "empty",
      advice: "delete",
      reasonAr: "الملف فاضي وما فيه محتوى.",
      reasonEn: "The file is empty.",
    };
  }

  if (file.category === "installers" && file.root === "downloads" && ageDays >= 30) {
    return {
      kind: "old-installer",
      advice: "delete",
      reasonAr: `مثبت في التنزيلات من ${ageDays} يوم. إذا البرنامج صار مثبّت، الملف نفسه غير ضروري.`,
      reasonEn: `Installer in Downloads from ${ageDays} days ago. If the app is already installed, the file itself is unnecessary.`,
    };
  }

  if (PERSONAL.has(file.category) && ageDays >= 180) {
    return {
      kind: "unused-personal",
      advice: "keep",
      reasonAr: `آخر تعديل من ${ageDays} يوم، بس هذا ملف شخصي. الأفضل يضل إلا إذا أنت متأكد إنك ما بتحتاجه.`,
      reasonEn: `Last edit was ${ageDays} days ago, but this is a personal file. Keep it unless you are sure you do not need it.`,
    };
  }

  if (!PERSONAL.has(file.category) && file.category !== "shortcuts" && ageDays >= 120) {
    return {
      kind: "unused",
      advice: "review",
      reasonAr: `ما تعدّل من ${ageDays} يوم. احذفه فقط إذا بتعرف إنه مش مستعمل.`,
      reasonEn: `Not modified for ${ageDays} days. Delete it only if you know it is unused.`,
    };
  }

  return null;
}

async function walk(
  dir: string,
  virtualPrefix: string,
  root: OrganizeTarget,
  depth: number,
  out: SeenFile[],
  devFolders: DevFolder[],
  state: { truncated: boolean; budget: number }
): Promise<void> {
  if (out.length >= MAX_FILES) {
    state.truncated = true;
    return;
  }

  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  const slice = entries.slice(0, MAX_PER_DIR);
  if (entries.length > MAX_PER_DIR) state.truncated = true;

  for (const entry of slice) {
    if (out.length >= MAX_FILES) {
      state.truncated = true;
      return;
    }
    if (entry.isSymbolicLink()) continue;

    const abs = path.join(dir, entry.name);
    const virtualPath = `${virtualPrefix}/${entry.name}`.replace(/\\/g, "/");

    if (entry.isDirectory() && DEV_DIRS.has(entry.name)) {
      try {
        const stat = await fs.stat(abs);
        const measured = await measureDir(abs, state);
        devFolders.push({
          name: entry.name,
          root,
          ageDays: Math.max(0, Math.floor((Date.now() - stat.mtimeMs) / 86_400_000)),
          place: virtualPrefix,
          size: measured.size,
          partial: measured.partial,
          unmeasured: measured.unmeasured,
        });
      } catch {
        /* unreadable folder */
      }
      continue;
    }

    if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;

    if (entry.isDirectory()) {
      if (depth < MAX_DEPTH) {
        await walk(abs, virtualPath, root, depth + 1, out, devFolders, state);
      }
      continue;
    }
    if (!entry.isFile()) continue;
    if (entry.name.toLowerCase() === "desktop.ini") continue;

    try {
      const stat = await fs.stat(abs);
      if (!stat.isFile()) continue;
      out.push({
        absolute: abs,
        virtualPath,
        name: entry.name,
        root,
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        category: classifyFile(entry.name),
        ext: extOf(entry.name),
      });
    } catch {
      /* unreadable file */
    }
  }
}

function toSuggestion(file: SeenFile, extra: { kind: SuggestionKind; advice: Advice; reasonAr: string; reasonEn: string }): FileSuggestion {
  return {
    virtualPath: file.virtualPath,
    name: file.name,
    root: file.root,
    size: file.size,
    modifiedAt: new Date(file.mtimeMs).toISOString(),
    ageDays: Math.max(0, Math.floor((Date.now() - file.mtimeMs) / 86_400_000)),
    ...extra,
  };
}

async function measureDir(dir: string, state: { budget: number }): Promise<{ size: number; partial: boolean; unmeasured: boolean }> {
  if (state.budget <= 0) return { size: 0, partial: true, unmeasured: true };
  const allowance = Math.min(3000, state.budget);
  let used = 0;
  let size = 0;
  let partial = false;
  const stack = [dir];
  while (stack.length && !partial) {
    const current = stack.pop();
    if (!current) break;
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const abs = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(abs);
        continue;
      }
      if (!entry.isFile()) continue;
      if (used >= allowance || state.budget <= 0) {
        partial = true;
        break;
      }
      state.budget -= 1;
      used += 1;
      try {
        size += (await fs.stat(abs)).size;
      } catch {
        /* skip one unreadable file */
      }
    }
  }
  return { size, partial, unmeasured: false };
}

const HASH_LIMIT = 40;
const HASH_MAX_BYTES = 80 * 1024 * 1024;

function sha256(filePath: string): Promise<string | null> {
  return new Promise((resolve) => {
    const hash = crypto.createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", () => resolve(null));
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function brief(file: SeenFile): ScanFileBrief {
  return {
    name: file.name,
    root: file.root,
    size: file.size,
    ageDays: Math.max(0, Math.floor((Date.now() - file.mtimeMs) / 86_400_000)),
  };
}

function buildInventory(seen: SeenFile[], devFolders: DevFolder[]): ScanInventory {
  const surface = seen.filter((file) => file.root === "desktop" || file.root === "downloads");
  const age90 = (file: SeenFile) => Date.now() - file.mtimeMs >= 90 * 86_400_000;
  const folderSizes = new Map<string, { place: string; root: OrganizeTargetId; size: number }>();
  for (const file of surface) {
    const parts = file.virtualPath.split("/");
    if (parts.length < 3) continue;
    const place = `${parts[0]}/${parts[1]}`;
    const current = folderSizes.get(place) ?? { place, root: file.root, size: 0 };
    current.size += file.size;
    folderSizes.set(place, current);
  }

  return {
    largestFiles: [...surface].sort((a, b) => b.size - a.size).slice(0, 5).map(brief),
    largestFolders: [...folderSizes.values()].sort((a, b) => b.size - a.size).slice(0, 5),
    oldCompressed: surface.filter((file) => file.category === "archives" && age90(file)).slice(0, 8).map(brief),
    oldInstallers: surface.filter((file) => file.category === "installers" && age90(file)).slice(0, 8).map(brief),
    copyNames: surface
      .filter((file) => /copy|\(\d+\)|نسخة/i.test(file.name))
      .slice(0, 8)
      .map(brief),
    counts: {
      pdf: seen.filter((file) => file.ext === "pdf").length,
      images: seen.filter((file) => file.category === "images").length,
      code: seen.filter((file) => CODE_EXT.has(file.ext)).length,
      archives: seen.filter((file) => file.category === "archives").length,
      installers: seen.filter((file) => file.category === "installers").length,
    },
    downloadExecutables: seen
      .filter((file) => file.root === "downloads" && SCRIPT_EXT.has(file.ext))
      .slice(0, 8)
      .map(brief),
    doubleExtensions: seen.filter((file) => DOUBLE_EXT.test(file.name)).slice(0, 8).map(brief),
    devFolders: devFolders.slice(0, 8),
  };
}

export async function scanFolders(targets: OrganizeTarget[]): Promise<ScanResult> {
  const seen: SeenFile[] = [];
  const devFolders: DevFolder[] = [];
  const state = { truncated: false, budget: 24000 };

  for (const target of targets) {
    const { absolute, virtual } = resolveVirtualPath(target);
    await walk(absolute, virtual, target, 0, seen, devFolders, state);
  }

  const byPath = new Map<string, FileSuggestion>();
  for (const file of seen) {
    const hit = adviceFor(file);
    if (hit) byPath.set(file.virtualPath, toSuggestion(file, hit));
  }

  const bySize = new Map<number, SeenFile[]>();
  for (const file of seen) {
    if (file.size === 0) continue;
    const list = bySize.get(file.size) ?? [];
    list.push(file);
    bySize.set(file.size, list);
  }

  let hashesUsed = 0;
  const markDuplicate = (copy: SeenFile, reasonAr: string, reasonEn: string) => {
    const existing = byPath.get(copy.virtualPath);
    if (existing && (existing.kind === "suspicious" || existing.kind === "junk" || existing.kind === "empty")) return;
    byPath.set(
      copy.virtualPath,
      toSuggestion(copy, {
        kind: "duplicate",
        advice: PERSONAL.has(copy.category) ? "review" : "delete",
        reasonAr,
        reasonEn,
      })
    );
  };

  for (const group of bySize.values()) {
    if (group.length < 2) continue;
    const hashed = new Map<string, SeenFile[]>();
    for (const file of group) {
      if (file.size > HASH_MAX_BYTES || hashesUsed >= HASH_LIMIT) continue;
      hashesUsed += 1;
      const hash = await sha256(file.absolute);
      if (!hash) continue;
      const list = hashed.get(hash) ?? [];
      list.push(file);
      hashed.set(hash, list);
    }
    for (const copies of hashed.values()) {
      if (copies.length < 2) continue;
      const sorted = [...copies].sort((a, b) => b.mtimeMs - a.mtimeMs);
      for (const copy of sorted.slice(1)) {
        markDuplicate(
          copy,
          "نفس البصمة SHA-256 حتى لو الاسم مختلف. النسخة الأحدث تبقى.",
          "Same SHA-256 even if the name differs. The newer copy stays."
        );
      }
    }
    const largeByName = new Map<string, SeenFile[]>();
    for (const file of group) {
      if (file.size <= HASH_MAX_BYTES) continue;
      const key = file.name.toLowerCase();
      const list = largeByName.get(key) ?? [];
      list.push(file);
      largeByName.set(key, list);
    }
    for (const copies of largeByName.values()) {
      if (copies.length < 2) continue;
      const sorted = [...copies].sort((a, b) => b.mtimeMs - a.mtimeMs);
      for (const copy of sorted.slice(1)) {
        markDuplicate(
          copy,
          "نفس الاسم والحجم، والملف أكبر من حد البصمة. النسخة الأحدث تبقى.",
          "Same name and size. The file is above the hash limit. The newer copy stays."
        );
      }
    }
  }

  const rank: Record<Advice, number> = { delete: 0, review: 1, keep: 2 };
  const suggestions = [...byPath.values()].sort((a, b) => rank[a.advice] - rank[b.advice] || b.size - a.size);

  const plans: OrganizePreview[] = [];
  for (const target of targets) {
    const plan = await planOrganize(target);
    const summary = (Object.keys(plan.summary) as FileCategory[])
      .filter((category) => plan.summary[category] > 0)
      .map((category) => ({ category, count: plan.summary[category] }));
    const preview = plan.moves
      .filter((move) => move.category === "images" || /\.pdf$/i.test(move.name))
      .slice(0, 6)
      .map((move) => ({ name: move.name, folder: move.categoryFolder, category: move.category }));
    plans.push({ target, moves: plan.moves.length, summary, preview });
  }

  const folderCounts: Record<string, number> = {};
  for (const file of seen) folderCounts[file.root] = (folderCounts[file.root] ?? 0) + 1;

  return {
    suggestions,
    plans,
    scannedFiles: seen.length,
    truncated: state.truncated,
    folderCounts,
    inventory: buildInventory(seen, devFolders),
  };
}

export function isSafeUserFile(virtualPath: string): boolean {
  const { root, relative, absolute } = resolveVirtualPath(virtualPath);
  if (!["desktop", "downloads", "pictures", "documents", "videos", "music"].includes(root)) return false;
  if (!relative) return false;
  const parts = relative.split(/[/\\]/);
  if (parts.some((part) => SKIP_DIRS.has(part) || part.startsWith("."))) return false;
  if (absolute.toLowerCase().includes(`${path.sep}windows${path.sep}`)) return false;
  return true;
}
