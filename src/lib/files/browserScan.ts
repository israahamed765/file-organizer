import type { FileCategory } from "@/lib/system/organize";
import type { StorageReport } from "@/lib/files/storage";
import type { Advice, FileSuggestion, OrganizePreview, OrganizeTargetId, RecycleEntry, ScanResult, SuggestionKind } from "@/types/organizer";

const FILE_CAP = 1200;
const HASH_LIMIT = 40;
const HASH_MAX = 80 * 1024 * 1024;
const HOLD_MS = 7 * 24 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
export const PICKED_STORAGE_KEY = "file-organizer-picked-storage";
const BIN = "سلة_التطبيق";

const SKIP = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  ".venv",
  "venv",
  "__pycache__",
  "target",
]);

const FOLDERS: Record<FileCategory, string> = {
  images: "منظم_صور",
  documents: "منظم_مستندات",
  videos: "منظم_فيديو",
  audio: "منظم_صوت",
  archives: "منظم_مضغوطات",
  installers: "منظم_برامج",
  shortcuts: "منظم_اختصارات",
  other: "منظم_اخرى",
};

const ORGANIZER = new Set(Object.values(FOLDERS));

type EntryRef = { parent: FileSystemDirectoryHandle; name: string };

type Picked = {
  name: string;
  relative: string;
  size: number;
  modified: number;
  loose: boolean;
  file: File | null;
};

let rootHandle: FileSystemDirectoryHandle | null = null;
let canWrite = false;
let folderLabel = "";
let rootId: OrganizeTargetId = "desktop";
const refs = new Map<string, EntryRef>();

export function browserCanWrite(): boolean {
  return canWrite && rootHandle !== null;
}

export function isPickerCancel(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "AbortError" || error.name === "NotAllowedError");
}

function classify(name: string): FileCategory {
  const lower = name.toLowerCase();
  if (/\.(lnk|url)$/i.test(lower)) return "shortcuts";
  if (/\.(png|jpe?g|gif|webp|bmp|heic|heif|tiff?|raw|cr2|nef|svg|ico)$/i.test(lower)) return "images";
  if (/\.(pdf|docx?|xlsx?|pptx?|txt|md|rtf|odt|ods|csv|json|xml)$/i.test(lower)) return "documents";
  if (/\.(mp4|mkv|avi|mov|wmv|webm|m4v|flv)$/i.test(lower)) return "videos";
  if (/\.(mp3|wav|flac|aac|ogg|m4a|wma)$/i.test(lower)) return "audio";
  if (/\.(zip|rar|7z|tar|gz|bz2|xz)$/i.test(lower)) return "archives";
  if (/\.(exe|msi|msix|dmg|apk|deb|rpm)$/i.test(lower)) return "installers";
  return "other";
}

function guessRoot(name: string): OrganizeTargetId {
  const n = name.toLowerCase();
  if (/download|تنزيل/.test(n)) return "downloads";
  if (/document|مستند/.test(n)) return "documents";
  if (/picture|photo|image|صور/.test(n)) return "pictures";
  if (/video|movie|فيديو/.test(n)) return "videos";
  if (/music|audio|موسيقى/.test(n)) return "music";
  return "desktop";
}

function personal(category: FileCategory): boolean {
  return category === "images" || category === "documents" || category === "videos" || category === "audio";
}

function suspiciousName(name: string): boolean {
  return /\.(exe|scr|bat|cmd|ps1|js|vbs|msi)$/i.test(name) && name.split(".").length > 2;
}

async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function suggest(item: Picked, kind: SuggestionKind, advice: Advice, reasonAr: string, reasonEn: string): FileSuggestion {
  return {
    virtualPath: `${rootId}/${item.relative}`,
    name: item.name,
    root: rootId,
    size: item.size,
    modifiedAt: new Date(item.modified).toISOString(),
    ageDays: Math.max(0, Math.floor((Date.now() - item.modified) / DAY)),
    kind,
    advice,
    reasonAr,
    reasonEn,
  };
}

async function buildScan(files: Picked[], truncated: boolean, recycle: RecycleEntry[]): Promise<{ scan: ScanResult; storage: StorageReport; recycle: RecycleEntry[] }> {
  const suggestions: FileSuggestion[] = [];
  const bySize = new Map<number, Picked[]>();
  for (const file of files) {
    const age = Math.max(0, Math.floor((Date.now() - file.modified) / DAY));
    const category = classify(file.name);
    if (file.size === 0) {
      suggestions.push(suggest(file, "empty", "review", "الملف فاضي.", "The file is empty."));
    } else if (suspiciousName(file.name)) {
      suggestions.push(suggest(file, "suspicious", "delete", "الامتداد المزدوج شكل غريب، مو حكم إنه فيروس.", "A double extension is a suspicious shape, not a virus verdict."));
    } else if (category === "installers" && age > 90) {
      suggestions.push(suggest(file, "old-installer", "delete", "مثبّت ما تعدّل من أكثر من 90 يوماً.", "An installer that has not changed in more than 90 days."));
    } else if (category === "archives" && age > 180) {
      suggestions.push(suggest(file, "unused", "review", "أرشيف ما تعدّل من أكثر من 6 شهور.", "An archive that has not changed in more than 6 months."));
    } else if (/copy|\(\d+\)/i.test(file.name)) {
      suggestions.push(suggest(file, "duplicate", personal(category) ? "review" : "delete", "الاسم شكله نسخة.", "The name looks like a copy."));
    } else if (personal(category) && age > 365) {
      suggestions.push(suggest(file, "unused-personal", "keep", "ملف شخصي قديم. الاقتراح إنه يبقى.", "An old personal file. The suggestion is to keep it."));
    }
    const group = bySize.get(file.size) ?? [];
    group.push(file);
    bySize.set(file.size, group);
  }

  let hashes = 0;
  for (const group of bySize.values()) {
    if (group.length < 2) continue;
    const hashed = new Map<string, Picked[]>();
    const large = group[0].size > HASH_MAX;
    for (const file of group) {
      let key = `${file.name}:${file.size}`;
      if (!large && file.file && hashes < HASH_LIMIT) {
        try {
          key = await sha256(file.file);
          hashes += 1;
        } catch {
          key = `${file.name}:${file.size}`;
        }
      }
      const same = hashed.get(key) ?? [];
      same.push(file);
      hashed.set(key, same);
    }
    for (const same of hashed.values()) {
      if (same.length < 2) continue;
      const ordered = [...same].sort((a, b) => b.modified - a.modified);
      const newest = ordered[0];
      const reasonAr = large ? "نفس الاسم والحجم، والملف أكبر من حد البصمة. النسخة الأحدث تبقى." : "نفس البصمة SHA-256 حتى لو الاسم مختلف. النسخة الأحدث تبقى.";
      const reasonEn = large ? "Same name and size, and the file is above the hash limit. The newest copy stays." : "Same SHA-256 hash even if the name differs. The newest copy stays.";
      for (const file of ordered) {
        const category = classify(file.name);
        const keep = file === newest;
        suggestions.push(
          suggest(
            file,
            "duplicate",
            keep ? "keep" : personal(category) ? "review" : "delete",
            keep ? "النسخة الأحدث. تبقى." : reasonAr,
            keep ? "Newest copy. It stays." : reasonEn
          )
        );
      }
    }
  }

  const loose = files.filter((file) => file.loose && !ORGANIZER.has(file.name));
  const summary = new Map<string, number>();
  for (const file of loose) {
    const category = classify(file.name);
    summary.set(category, (summary.get(category) ?? 0) + 1);
  }
  const preview = loose
    .filter((file) => classify(file.name) === "images" || /\.pdf$/i.test(file.name))
    .slice(0, 6)
    .map((file) => ({ name: file.name, folder: FOLDERS[classify(file.name)], category: classify(file.name) }));
  const plan: OrganizePreview = {
    target: rootId,
    moves: loose.length,
    summary: [...summary.entries()].map(([category, count]) => ({ category, count })),
    preview,
  };

  const counts = { pdf: 0, images: 0, code: 0, archives: 0, installers: 0 };
  for (const file of files) {
    const category = classify(file.name);
    if (category === "images") counts.images += 1;
    if (category === "archives") counts.archives += 1;
    if (category === "installers") counts.installers += 1;
    if (/\.pdf$/i.test(file.name)) counts.pdf += 1;
    if (/\.(js|ts|tsx|jsx|py|java|cs|go|rs|php)$/i.test(file.name)) counts.code += 1;
  }
  const briefs = (list: Picked[]) =>
    list.slice(0, 8).map((file) => ({
      name: file.name,
      root: rootId,
      size: file.size,
      ageDays: Math.max(0, Math.floor((Date.now() - file.modified) / DAY)),
    }));
  const byBytes = [...files].sort((a, b) => b.size - a.size);
  const folderBytes = new Map<string, { bytes: number; modified: number }>();
  for (const file of files) {
    const top = file.relative.split("/")[0];
    if (!file.relative.includes("/")) continue;
    const current = folderBytes.get(top) ?? { bytes: 0, modified: 0 };
    current.bytes += file.size;
    current.modified = Math.max(current.modified, file.modified);
    folderBytes.set(top, current);
  }

  const scan: ScanResult = {
    suggestions: suggestions.slice(0, 300),
    plans: loose.length ? [plan] : [],
    scannedFiles: files.length,
    truncated,
    folderCounts: { [rootId]: files.length },
    inventory: {
      largestFiles: briefs(byBytes),
      largestFolders: [...folderBytes.entries()]
        .sort((a, b) => b[1].bytes - a[1].bytes)
        .slice(0, 4)
        .map(([place, info]) => ({ place, root: rootId, size: info.bytes })),
      oldCompressed: briefs(files.filter((file) => classify(file.name) === "archives" && Date.now() - file.modified > 180 * DAY)),
      oldInstallers: briefs(files.filter((file) => classify(file.name) === "installers" && Date.now() - file.modified > 90 * DAY)),
      copyNames: briefs(files.filter((file) => /copy|\(\d+\)/i.test(file.name))),
      counts,
      downloadExecutables: rootId === "downloads" ? briefs(files.filter((file) => classify(file.name) === "installers")) : [],
      doubleExtensions: briefs(files.filter((file) => suspiciousName(file.name))),
      devFolders: [],
    },
  };

  const categories = new Map<FileCategory, number>();
  for (const file of files) {
    const category = classify(file.name);
    categories.set(category, (categories.get(category) ?? 0) + file.size);
  }
  const now = Date.now();
  const days = Array.from({ length: 7 }, (_, index) => {
    const start = now - (6 - index) * DAY;
    return files.filter((file) => file.modified >= start && file.modified < start + DAY).length;
  });
  const storage: StorageReport = {
    total: 0,
    free: 0,
    used: files.reduce((sum, file) => sum + file.size, 0),
    diskKnown: false,
    partial: truncated,
    seen: files.length,
    changedToday: files.filter((file) => now - file.modified < DAY).length,
    days,
    categories: [...categories.entries()].map(([id, bytes]) => ({ id, bytes })),
    recent: [...files]
      .sort((a, b) => b.modified - a.modified)
      .slice(0, 3)
      .map((file) => ({
        name: file.name,
        root: rootId,
        bytes: file.size,
        ageMs: Math.max(0, now - file.modified),
        category: classify(file.name),
      })),
    folders: [...folderBytes.entries()]
      .sort((a, b) => b[1].bytes - a[1].bytes)
      .slice(0, 4)
      .map(([name, info]) => ({
        name,
        root: rootId,
        bytes: info.bytes,
        ageDays: Math.max(0, Math.floor((now - info.modified) / DAY)),
        partial: truncated,
      })),
    copies: sumMatch(files, (file) => /copy|\(\d+\)/i.test(file.name)),
    oldInstallers: sumMatch(files, (file) => classify(file.name) === "installers" && now - file.modified > 90 * DAY),
    oldArchives: sumMatch(files, (file) => classify(file.name) === "archives" && now - file.modified > 180 * DAY),
  };

  return { scan, storage, recycle };
}

function sumMatch(files: Picked[], test: (file: Picked) => boolean): { count: number; bytes: number } {
  const matched = files.filter(test);
  return { count: matched.length, bytes: matched.reduce((sum, file) => sum + file.size, 0) };
}

async function* readEntries(dir: FileSystemDirectoryHandle): AsyncGenerator<[string, FileSystemHandle]> {
  const readable = dir as FileSystemDirectoryHandle & {
    entries?: () => AsyncIterable<[string, FileSystemHandle]>;
    values?: () => AsyncIterable<FileSystemHandle>;
  };
  if (readable.entries) {
    yield* readable.entries();
    return;
  }
  if (readable.values) {
    for await (const handle of readable.values()) yield [handle.name, handle];
  }
}

async function walkHandle(dir: FileSystemDirectoryHandle, prefix: string, depth: number, state: { n: number; truncated: boolean }, out: Picked[]) {
  if (depth > 2) return;
  for await (const [name, handle] of readEntries(dir)) {
    if (state.n >= FILE_CAP) {
      state.truncated = true;
      return;
    }
    if (name.startsWith(".") || SKIP.has(name.toLowerCase()) || ORGANIZER.has(name)) continue;
    if (name === BIN && handle.kind === "directory") continue;
    if (handle.kind === "directory") {
      if (depth < 2) await walkHandle(handle as FileSystemDirectoryHandle, prefix ? `${prefix}/${name}` : name, depth + 1, state, out);
      continue;
    }
    const file = await (handle as FileSystemFileHandle).getFile();
    const relative = prefix ? `${prefix}/${name}` : name;
    refs.set(relative, { parent: dir, name });
    out.push({ name, relative, size: file.size, modified: file.lastModified, loose: depth === 1, file });
    state.n += 1;
  }
}

async function readRecycle(): Promise<RecycleEntry[]> {
  if (!rootHandle) return [];
  try {
    const bin = await rootHandle.getDirectoryHandle(BIN);
    const handle = await bin.getFileHandle("manifest.json");
    const text = await (await handle.getFile()).text();
    const parsed = JSON.parse(text) as { items?: RecycleEntry[] };
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    return items.map((item) => ({
      ...item,
      daysLeft: Math.max(0, Math.ceil((new Date(item.deletedAt).getTime() + HOLD_MS - Date.now()) / DAY)),
    }));
  } catch {
    return [];
  }
}

async function saveRecycle(items: RecycleEntry[]) {
  if (!rootHandle || !canWrite) return;
  const bin = await rootHandle.getDirectoryHandle(BIN, { create: true });
  const handle = await bin.getFileHandle("manifest.json", { create: true });
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify({ items }));
  await writable.close();
}

function fromInput(files: File[]): { picked: Picked[]; truncated: boolean; label: string } {
  const label = files[0]?.webkitRelativePath?.split("/")[0] || files[0]?.name || "folder";
  const picked: Picked[] = [];
  let truncated = false;
  for (const file of files) {
    if (picked.length >= FILE_CAP) {
      truncated = true;
      break;
    }
    const parts = (file.webkitRelativePath || file.name).split("/").filter(Boolean);
    const relativeParts = parts[0] === label ? parts.slice(1) : parts;
    if (relativeParts.length === 0 || relativeParts.length > 2) continue;
    if (relativeParts.some((part) => part.startsWith(".") || SKIP.has(part.toLowerCase()) || ORGANIZER.has(part) || part === BIN)) continue;
    picked.push({
      name: file.name,
      relative: relativeParts.join("/"),
      size: file.size,
      modified: file.lastModified,
      loose: relativeParts.length === 1,
      file,
    });
  }
  return { picked, truncated, label };
}

function pickWithInput(): Promise<File[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
    input.onchange = () => {
      const list = Array.from(input.files ?? []);
      if (!list.length) reject(new DOMException("aborted", "AbortError"));
      else resolve(list);
    };
    input.addEventListener("cancel", () => reject(new DOMException("aborted", "AbortError")));
    input.click();
  });
}

async function openDirectory(): Promise<FileSystemDirectoryHandle | null> {
  const picker = (window as Window & { showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
  if (!picker) {
    rootHandle = null;
    canWrite = false;
    return null;
  }
  try {
    rootHandle = await picker({ mode: "readwrite" });
    canWrite = true;
  } catch (error) {
    if (isPickerCancel(error)) throw error;
    rootHandle = await picker({ mode: "read" });
    canWrite = false;
  }
  return rootHandle;
}

export async function pickAndScan(): Promise<{ scan: ScanResult; storage: StorageReport; recycle: RecycleEntry[]; folder: string }> {
  refs.clear();
  rootHandle = null;
  canWrite = false;
  const opened = await openDirectory();
  let picked: Picked[] = [];
  let truncated = false;
  if (opened) {
    folderLabel = opened.name;
    rootId = guessRoot(folderLabel);
    const state = { n: 0, truncated: false };
    await walkHandle(opened, "", 1, state, picked);
    truncated = state.truncated;
  } else {
    const chosen = fromInput(await pickWithInput());
    picked = chosen.picked;
    truncated = chosen.truncated;
    folderLabel = chosen.label;
    rootId = guessRoot(folderLabel);
  }
  const recycle = await readRecycle();
  const built = await buildScan(picked, truncated, recycle);
  sessionStorage.setItem(PICKED_STORAGE_KEY, JSON.stringify(built.storage));
  return { ...built, folder: folderLabel };
}

async function uniqueName(dir: FileSystemDirectoryHandle, name: string): Promise<string> {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let next = name;
  for (let i = 1; i < 50; i += 1) {
    try {
      await dir.getFileHandle(next);
      next = `${base}_${i}${ext}`;
    } catch {
      return next;
    }
  }
  return `${base}_${Date.now()}${ext}`;
}

async function moveEntry(parent: FileSystemDirectoryHandle, name: string, destDir: FileSystemDirectoryHandle): Promise<string> {
  const source = await parent.getFileHandle(name);
  const file = await source.getFile();
  const destName = await uniqueName(destDir, name);
  const dest = await destDir.getFileHandle(destName, { create: true });
  const writable = await dest.createWritable();
  try {
    await writable.write(file);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => undefined);
    await destDir.removeEntry(destName).catch(() => undefined);
    throw error;
  }
  await parent.removeEntry(name);
  return destName;
}

export async function organizePicked(): Promise<{ moved: number; failed: number }> {
  if (!rootHandle || !canWrite) return { moved: 0, failed: 0 };
  let moved = 0;
  let failed = 0;
  for (const [relative, ref] of refs) {
    if (relative.includes("/")) continue;
    const category = classify(ref.name);
    try {
      const dest = await rootHandle.getDirectoryHandle(FOLDERS[category], { create: true });
      await moveEntry(ref.parent, ref.name, dest);
      refs.delete(relative);
      moved += 1;
    } catch {
      failed += 1;
    }
  }
  return { moved, failed };
}

function relativeFromVirtual(virtualPath: string): string {
  const prefix = `${rootId}/`;
  return virtualPath.startsWith(prefix) ? virtualPath.slice(prefix.length) : virtualPath;
}

export async function binPicked(paths: string[]): Promise<{ moved: number; failed: number; items: RecycleEntry[] }> {
  if (!rootHandle || !canWrite) return { moved: 0, failed: 0, items: await readRecycle() };
  const bin = await rootHandle.getDirectoryHandle(BIN, { create: true });
  const items = await readRecycle();
  let moved = 0;
  let failed = 0;
  for (const virtualPath of paths) {
    const relative = relativeFromVirtual(virtualPath);
    const ref = refs.get(relative);
    if (!ref) {
      failed += 1;
      continue;
    }
    try {
      const file = await (await ref.parent.getFileHandle(ref.name)).getFile();
      const destName = await moveEntry(ref.parent, ref.name, bin);
      refs.delete(relative);
      items.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: destName,
        originalVirtualPath: virtualPath,
        deletedAt: new Date().toISOString(),
        size: file.size,
        daysLeft: 7,
      });
      moved += 1;
    } catch {
      failed += 1;
    }
  }
  await saveRecycle(items);
  return { moved, failed, items };
}

export async function restorePicked(id: string): Promise<RecycleEntry[]> {
  if (!rootHandle || !canWrite) return readRecycle();
  const items = await readRecycle();
  const item = items.find((entry) => entry.id === id);
  if (!item) return items;
  const bin = await rootHandle.getDirectoryHandle(BIN);
  const relative = relativeFromVirtual(item.originalVirtualPath);
  const parentParts = relative.split("/").slice(0, -1);
  let parent = rootHandle;
  for (const part of parentParts) parent = await parent.getDirectoryHandle(part, { create: true });
  await moveEntry(bin, item.name, parent);
  const next = items.filter((entry) => entry.id !== id);
  await saveRecycle(next);
  return next;
}

export async function purgePicked(id: string): Promise<RecycleEntry[]> {
  if (!rootHandle || !canWrite) return readRecycle();
  const items = await readRecycle();
  const item = items.find((entry) => entry.id === id);
  if (!item || item.daysLeft > 0) return items;
  const bin = await rootHandle.getDirectoryHandle(BIN);
  await bin.removeEntry(item.name);
  const next = items.filter((entry) => entry.id !== id);
  await saveRecycle(next);
  return next;
}
