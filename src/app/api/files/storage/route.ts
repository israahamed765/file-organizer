import { NextResponse } from "next/server";
import { windowsOnly } from "@/lib/files/platform";
import { readStorage } from "@/lib/files/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const report = await readStorage();
    return NextResponse.json({ success: true, report });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Storage failed" },
      { status: 400 }
    );
  }
}
