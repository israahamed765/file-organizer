import { NextResponse } from "next/server";
import { readDefenderStatus } from "@/lib/files/defender";
import { windowsOnly } from "@/lib/files/platform";
import { runProtectScan } from "@/lib/files/protect";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  const status = await readDefenderStatus();
  return NextResponse.json({ success: true, ...status });
}

export async function POST() {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const report = await runProtectScan();
    return NextResponse.json({ success: true, report });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Protect scan failed" },
      { status: 400 }
    );
  }
}
