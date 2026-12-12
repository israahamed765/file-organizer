import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { movePath } from "@/lib/files/move";
import { RECYCLE_DIR, ensureSandbox, isProtectedRoot, resolveVirtualPath } from "@/lib/system/sandbox";

export interface RecycleItem {
  id: string;
  name: string;
  originalVirtualPath: string;
  originalAbsolutePath: string;
  deletedAt: string;
  isDirectory: boolean;
  size: number;
}

const HOLD_MS = 7 * 24 * 60 * 60 * 1000;

export function daysUntilPurge(deletedAt: string): number {
  const left = HOLD_MS - (Date.now() - new Date(deletedAt).getTime());
  if (left <= 0) return 0;
  return Math.ceil(left / (24 * 60 * 60 * 1000));
}

function entryDir(id: string): string {
  if (!/^[\w-]+$/.test(id)) throw new Error("Invalid recycle id");
  return path.join(RECYCLE_DIR, id);
}

export async function deleteSandboxPath(virtualPath: string): Promise<{ recycleId: string }> {
  ensureSandbox();
  const { absolute, virtual } = resolveVirtualPath(virtualPath);
  if (isProtectedRoot(virtual) || absolute.startsWith(RECYCLE_DIR)) {
    throw new Error("This path cannot be deleted");
  }

  const stat = await fs.stat(absolute);
  const name = path.basename(absolute);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const dir = entryDir(id);
  await fs.mkdir(dir, { recursive: true });
  await movePath(absolute, path.join(dir, name));

  const meta: RecycleItem = {
    id,
    name,
    originalVirtualPath: virtual,
    originalAbsolutePath: absolute,
    deletedAt: new Date().toISOString(),
    isDirectory: stat.isDirectory(),
    size: stat.isDirectory() ? 0 : stat.size,
  };
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta), "utf-8");
  return { recycleId: id };
}

export async function listRecycleBin(): Promise<RecycleItem[]> {
  ensureSandbox();
  if (!fsSync.existsSync(RECYCLE_DIR)) return [];
  const dirs = await fs.readdir(RECYCLE_DIR, { withFileTypes: true });
  const items: RecycleItem[] = [];
  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    try {
      const raw = await fs.readFile(path.join(RECYCLE_DIR, dir.name, "meta.json"), "utf-8");
      items.push(JSON.parse(raw) as RecycleItem);
    } catch {
      /* skip a broken entry */
    }
  }
  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function restoreFromRecycle(id: string): Promise<{ path: string }> {
  ensureSandbox();
  const dir = entryDir(id);
  const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"), "utf-8")) as RecycleItem;
  if (fsSync.existsSync(meta.originalAbsolutePath)) {
    throw new Error("Cannot restore because a file is already there");
  }
  await movePath(path.join(dir, meta.name), meta.originalAbsolutePath);
  await fs.rm(dir, { recursive: true, force: true });
  return { path: meta.originalVirtualPath };
}

export async function purgeFromRecycle(id: string): Promise<void> {
  ensureSandbox();
  const dir = entryDir(id);
  if (!fsSync.existsSync(dir)) throw new Error("Item not found in recycle bin");
  const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"), "utf-8")) as RecycleItem;
  const daysLeft = daysUntilPurge(meta.deletedAt);
  if (daysLeft > 0) throw new Error(`Permanent delete waits ${daysLeft} more days`);
  await fs.rm(dir, { recursive: true, force: true });
}
