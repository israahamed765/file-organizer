import path from "path";
import fs from "fs";
import os from "os";
import { execSync } from "child_process";

const PROJECT_ROOT = process.cwd();
export const SANDBOX_DIR = path.join(PROJECT_ROOT, "sandbox");
export const RECYCLE_DIR = path.join(SANDBOX_DIR, "recycle-bin");

export type RootId = string;

const FIXED_ROOT_LABELS: Record<string, string> = {
  sandbox: "Sandbox",
  desktop: "Desktop",
  pictures: "Pictures",
  documents: "Documents",
  downloads: "Downloads",
  videos: "Videos",
  music: "Music",
  home: "User Home",
};

function getHome() {
  return os.homedir();
}

function runPs(command: string): string | null {
  if (process.platform !== "win32") return null;
  try {
    // Return UTF-8 path as Base64 to avoid Arabic/Unicode console corruption
    const wrapped = `[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((${command})))`;
    const b64 = execSync(`powershell -NoProfile -Command ${JSON.stringify(wrapped)}`, {
      encoding: "utf8",
      windowsHide: true,
    }).trim();
    if (!b64) return null;
    return Buffer.from(b64, "base64").toString("utf8").trim() || null;
  } catch {
    return null;
  }
}

function firstExisting(candidates: (string | null | undefined)[]): string | null {
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

function resolveKnownFolder(
  envGetFolder: string | null,
  shellName: string | null,
  fallbacks: string[]
): string {
  const fromEnv = envGetFolder
    ? runPs(`[Environment]::GetFolderPath('${envGetFolder}')`)
    : null;

  const fromShell = shellName
    ? runPs(`(New-Object -ComObject Shell.Application).NameSpace('shell:${shellName}').Self.Path`)
    : null;

  const fromReg = shellName
    ? null
    : null;

  const found = firstExisting([fromEnv, fromShell, fromReg, ...fallbacks]);
  return found ?? fallbacks[fallbacks.length - 1] ?? getHome();
}

let rootCache: Map<string, string> | null = null;

function buildRootMap(): Map<string, string> {
  if (rootCache) return rootCache;
  const map = new Map<string, string>();
  const home = getHome();

  map.set("sandbox", SANDBOX_DIR);
  map.set(
    "desktop",
    resolveKnownFolder("Desktop", "Desktop", [
      path.join(home, "OneDrive", "Desktop"),
      path.join(home, "Desktop"),
    ])
  );
  map.set(
    "pictures",
    resolveKnownFolder("MyPictures", "My Pictures", [
      path.join(home, "OneDrive", "Pictures"),
      path.join(home, "Pictures"),
      path.join(home, "OneDrive", "الصور"),
    ])
  );
  map.set(
    "documents",
    resolveKnownFolder("MyDocuments", "Personal", [
      path.join(home, "OneDrive", "Documents"),
      path.join(home, "Documents"),
    ])
  );
  map.set(
    "downloads",
    resolveKnownFolder(null, "Downloads", [
      path.join(home, "Downloads"),
      path.join(home, "OneDrive", "Downloads"),
    ])
  );
  map.set(
    "videos",
    resolveKnownFolder("MyVideos", "My Video", [
      path.join(home, "OneDrive", "Videos"),
      path.join(home, "Videos"),
    ])
  );
  map.set(
    "music",
    resolveKnownFolder("MyMusic", "My Music", [
      path.join(home, "OneDrive", "Music"),
      path.join(home, "Music"),
    ])
  );
  map.set("home", home);

  // Drives: C:\, D:\, ...
  if (process.platform === "win32") {
    for (const letter of "CDEFGHIJKLMNOPQRSTUVWXYZ") {
      const root = `${letter}:\\`;
      try {
        if (fs.existsSync(root)) {
          map.set(`drive_${letter.toLowerCase()}`, root);
        }
      } catch {
        /* skip */
      }
    }
  } else {
    map.set("drive_root", "/");
  }

  rootCache = map;
  return map;
}

export function getRootAbsolute(root: RootId): string {
  const map = buildRootMap();
  const abs = map.get(root);
  if (!abs) throw new Error(`Unknown root: ${root}`);
  return abs;
}

export function getRootLabel(root: RootId): string {
  if (FIXED_ROOT_LABELS[root]) return FIXED_ROOT_LABELS[root];
  if (root.startsWith("drive_")) return `${root.slice(6).toUpperCase()}: Drive`;
  return root;
}

export function ensureSandbox() {
  if (!fs.existsSync(SANDBOX_DIR)) {
    fs.mkdirSync(SANDBOX_DIR, { recursive: true });
  }
  if (!fs.existsSync(RECYCLE_DIR)) {
    fs.mkdirSync(RECYCLE_DIR, { recursive: true });
  }
}

export function parseVirtualPath(virtualPath: string): { root: RootId; relative: string } {
  const cleaned = String(virtualPath || "")
    .replace(/^[/\\]+/, "")
    .replace(/\\/g, "/");

  if (!cleaned) throw new Error("Path required");

  const map = buildRootMap();
  const first = cleaned.split("/")[0];
  if (map.has(first)) {
    return { root: first, relative: cleaned.slice(first.length).replace(/^[/\\]+/, "") };
  }

  // Legacy bare paths → sandbox
  return { root: "sandbox", relative: cleaned };
}

export function resolveVirtualPath(virtualPath: string): {
  root: RootId;
  relative: string;
  absolute: string;
  virtual: string;
} {
  ensureSandbox();
  const { root, relative } = parseVirtualPath(virtualPath);
  const rootAbs = getRootAbsolute(root);

  if (!fs.existsSync(rootAbs)) {
    throw new Error(`Folder not found: ${getRootLabel(root)} (${rootAbs})`);
  }

  const absolute = relative ? path.resolve(rootAbs, relative) : path.resolve(rootAbs);
  const normalizedRoot = path.resolve(rootAbs);

  // Drive roots end with \ — still validate containment
  const rootWithSep = normalizedRoot.endsWith(path.sep) ? normalizedRoot : normalizedRoot + path.sep;
  if (absolute !== normalizedRoot && !absolute.startsWith(rootWithSep)) {
    throw new Error("Access denied: path outside allowed folder");
  }

  const virtual = relative ? `${root}/${relative.replace(/\\/g, "/")}` : root;
  return { root, relative, absolute, virtual };
}

export function isProtectedRoot(virtual: string): boolean {
  const map = buildRootMap();
  return map.has(virtual);
}
