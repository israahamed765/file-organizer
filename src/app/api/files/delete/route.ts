import fs from "fs/promises";
import { NextResponse } from "next/server";
import { windowsOnly } from "@/lib/files/platform";
import { isSafeUserFile } from "@/lib/files/suggestions";
import { deleteSandboxPath } from "@/lib/files/recycle";
import { resolveVirtualPath } from "@/lib/system/sandbox";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const body = await request.json();
    if (body.confirmed !== true) {
      return NextResponse.json({ success: false, error: "Confirmation required" }, { status: 400 });
    }
    const paths: string[] = Array.isArray(body.paths) ? body.paths.filter((item: unknown) => typeof item === "string") : [];
    if (!paths.length || paths.length > 100) {
      return NextResponse.json({ success: false, error: "Choose 1 to 100 files" }, { status: 400 });
    }

    const moved: string[] = [];
    const failed: { path: string; error: string }[] = [];

    for (const virtualPath of paths) {
      try {
        if (!isSafeUserFile(virtualPath)) {
          throw new Error("This file is outside the folders you can clean");
        }
        const { absolute } = resolveVirtualPath(virtualPath);
        const stat = await fs.stat(absolute);
        if (stat.isDirectory()) throw new Error("Folders are not deleted");
        await deleteSandboxPath(virtualPath);
        moved.push(virtualPath);
      } catch (e) {
        failed.push({ path: virtualPath, error: e instanceof Error ? e.message : "Delete failed" });
      }
    }

    return NextResponse.json({ success: true, moved: moved.length, failed });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Delete failed" },
      { status: 400 }
    );
  }
}
