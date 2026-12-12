import { NextResponse } from "next/server";
import { windowsOnly } from "@/lib/files/platform";
import { scanFolders } from "@/lib/files/suggestions";
import { isOrganizeTarget, type OrganizeTarget } from "@/lib/system/organize";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const body = await request.json();
    const raw = Array.isArray(body.targets) ? body.targets : ["desktop", "downloads"];
    const targets = raw.filter((item: unknown): item is OrganizeTarget => typeof item === "string" && isOrganizeTarget(item));
    if (!targets.length) {
      return NextResponse.json({ success: false, error: "Choose at least one folder" }, { status: 400 });
    }
    const result = await scanFolders(targets);
    return NextResponse.json({ success: true, ...result });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Scan failed" },
      { status: 400 }
    );
  }
}
