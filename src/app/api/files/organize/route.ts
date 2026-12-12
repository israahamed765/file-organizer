import { NextResponse } from "next/server";
import { windowsOnly } from "@/lib/files/platform";
import { executeOrganize, isOrganizeTarget, type OrganizeTarget } from "@/lib/system/organize";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const body = await request.json();
    if (body.confirmed !== true) {
      return NextResponse.json({ success: false, error: "Confirmation required" }, { status: 400 });
    }
    const raw = Array.isArray(body.targets) ? body.targets : [];
    const targets = raw.filter((item: unknown): item is OrganizeTarget => typeof item === "string" && isOrganizeTarget(item));
    if (!targets.length) {
      return NextResponse.json({ success: false, error: "Choose at least one folder" }, { status: 400 });
    }

    const results = [];
    for (const target of targets) {
      results.push(await executeOrganize(target));
    }
    const moved = results.reduce((sum, item) => sum + item.moved, 0);
    const failed = results.reduce((sum, item) => sum + item.failed.length, 0);
    return NextResponse.json({ success: true, moved, failed, results });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Organize failed" },
      { status: 400 }
    );
  }
}
