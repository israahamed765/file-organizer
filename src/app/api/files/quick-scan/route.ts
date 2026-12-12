import { NextResponse } from "next/server";
import { startQuickScan } from "@/lib/files/defender";
import { windowsOnly } from "@/lib/files/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const body = await request.json();
    if (body.confirmed !== true) {
      return NextResponse.json({ success: false, error: "Confirmation required" }, { status: 400 });
    }
    const started = startQuickScan();
    if (!started) {
      return NextResponse.json({ success: false, error: "Windows quick scan could not start" }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Quick scan failed" },
      { status: 400 }
    );
  }
}
