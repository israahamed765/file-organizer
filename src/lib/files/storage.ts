import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { classifyFile, type FileCategory } from "@/lib/system/organize";
import { getRootAbsolute } from "@/lib/system/sandbox";

const execFileAsync = promisify(execFile);

const ROOTS = ["desktop", "downloads", "documents", "pictures", "videos", "music"] as const;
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
  "$recycle.bin",
  "system volume information",
  "windows",
  "program files",
  "program files (x86)",
  "appdata",
]);
const FILE_BUDGET = 4000;
const FOLDER_CAP = 800;
const DAY = 24 * 60 * 60 * 1000;

export interface StorageFolder {
  name: string;
  root: string;
  bytes: number;
  ageDays: number;
  partial: boolean;
}

export interface StorageFile {
  name: string;
  root: string;
  bytes: number;
  ageMs: number;
  category: FileCategory;
}

export interface StorageReport {
  total: number;
  free: number;
  used: number;
  diskKnown: boolean;
  partial: boolean;
  seen: number;
  changedToday: number;
  days: number[];
  categories: { id: FileCategory; bytes: number }[];
  recent: StorageFile[];
  folders: StorageFolder[];
  copies: { count: number; bytes: number };
  oldInstallers: { count: number; bytes: number };
  oldArchives: { count: number; bytes: number };
}

async function readDisk(): Promise<{ total: number; free: number }> {
  if (process.platform !== "win32") return { total: 0, free: 0 };
  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Get-CimInstance Win32_LogicalDisk -Filter \"DriveType=3\" | Select-Object Size,FreeSpace | ConvertTo-Json -Compress",
      ],
      { timeout: 15000, windowsHide: true, encoding: "utf8" }
    );
    const text = String(stdout).trim();
    if (!text) return { total: 0, free: 0 };
    const parsed = JSON.parse(text) as { Size?: number; FreeSpace?: number } | { Size?: number; FreeSpace?: number }[];
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows.reduce(
      (sum, row) => ({
        total: sum.total + Number(row.Size || 0),
        free: sum.free + Number(row.FreeSpace || 0),
      }),
      { total: 0, free: 0 }
    );
  } catch {
    return { total: 0, free: 0 };
  }
}

export async function readStorage(): Promise<StorageReport> {
  const disk = await readDisk();
  const now = Date.now();
  const state = { budget: FILE_BUDGET, partial: false };
  const categories = new Map<FileCategory, number>();
  const days = [0, 0, 0, 0, 0, 0, 0];
  const recent: StorageFile[] = [];
  const folders: StorageFolder[] = [];
  const copies = { count: 0, bytes: 0 };
  const oldInstallers = { count: 0, bytes: 0 };
  const oldArchives = { count: 0, bytes: 0 };
  let seen = 0;
  let changedToday = 0;

  const note = (file: StorageFile) => {
    seen += 1;
    categories.set(file.category, (categories.get(file.category) ?? 0) + file.bytes);
    if (file.ageMs < DAY) changedToday += 1;
    const day = Math.floor(file.ageMs / DAY);
    if (day >= 0 && day < 7) days[6 - day] += 1;
    if (file.category === "archives" && file.ageMs > 180 * DAY) {
      oldArchives.count += 1;
      oldArchives.bytes += file.bytes;
    }
    if (file.category === "installers" && file.ageMs > 90 * DAY) {
      oldInstallers.count += 1;
      oldInstallers.bytes += file.bytes;
    }
    if (/copy|\(\d+\)/i.test(file.name)) {
      copies.count += 1;
      copies.bytes += file.bytes;
    }
    recent.push(file);
  };

  async function walk(dir: string, root: string, cap: number): Promise<{ bytes: number; partial: boolean }> {
    let bytes = 0;
    let used = 0;
    let partial = false;
    const stack = [dir];
    while (stack.length && used < cap && state.budget > 0) {
      const current = stack.pop();
      if (!current) break;
      let entries;
      try {
        entries = await fs.readdir(current, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (used >= cap || state.budget <= 0) {
          partial = true;
          state.partial = true;
          break;
        }
        if (entry.isSymbolicLink()) continue;
        if (SKIP.has(entry.name.toLowerCase())) continue;
        const abs = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(abs);
          continue;
        }
        if (!entry.isFile() || entry.name.toLowerCase() === "desktop.ini") continue;
        state.budget -= 1;
        used += 1;
        try {
          const stat = await fs.stat(abs);
          if (!stat.isFile()) continue;
          const file: StorageFile = {
            name: entry.name,
            root,
            bytes: stat.size,
            ageMs: Math.max(0, now - stat.mtimeMs),
            category: classifyFile(entry.name),
          };
          bytes += stat.size;
          note(file);
        } catch {
          /* unreadable file */
        }
      }
    }
    if (stack.length) {
      partial = true;
      state.partial = true;
    }
    return { bytes, partial };
  }

  async function walkFiles(dir: string, root: string, names: string[]) {
    for (const name of names) {
      if (state.budget <= 0) {
        state.partial = true;
        return;
      }
      state.budget -= 1;
      try {
        const stat = await fs.stat(path.join(dir, name));
        if (!stat.isFile()) continue;
        note({
          name,
          root,
          bytes: stat.size,
          ageMs: Math.max(0, now - stat.mtimeMs),
          category: classifyFile(name),
        });
      } catch {
        /* skip */
      }
    }
  }

  for (const root of ROOTS) {
    let absolute: string;
    try {
      absolute = getRootAbsolute(root);
    } catch {
      continue;
    }
    let entries;
    try {
      entries = await fs.readdir(absolute, { withFileTypes: true });
    } catch {
      continue;
    }
    const loose: string[] = [];
    for (const entry of entries) {
      if (entry.isSymbolicLink() || SKIP.has(entry.name.toLowerCase())) continue;
      const abs = path.join(absolute, entry.name);
      if (entry.isDirectory()) {
        try {
          const stat = await fs.stat(abs);
          const measured = await walk(abs, root, FOLDER_CAP);
          folders.push({
            name: entry.name,
            root,
            bytes: measured.bytes,
            ageDays: Math.max(0, Math.floor((now - stat.mtimeMs) / DAY)),
            partial: measured.partial,
          });
        } catch {
          /* unreadable folder */
        }
        continue;
      }
      if (entry.isFile() && entry.name.toLowerCase() !== "desktop.ini") loose.push(entry.name);
    }
    if (loose.length) await walkFiles(absolute, root, loose);
  }

  recent.sort((a, b) => a.ageMs - b.ageMs);
  folders.sort((a, b) => b.bytes - a.bytes);

  return {
    total: disk.total,
    free: disk.free,
    used: Math.max(0, disk.total - disk.free),
    diskKnown: disk.total > 0,
    partial: state.partial,
    seen,
    changedToday,
    days,
    categories: [...categories.entries()]
      .map(([id, bytes]) => ({ id, bytes }))
      .filter((item) => item.bytes > 0)
      .sort((a, b) => b.bytes - a.bytes),
    recent: recent.slice(0, 3),
    folders: folders.filter((item) => item.bytes > 0).slice(0, 4),
    copies,
    oldInstallers,
    oldArchives,
  };
}
