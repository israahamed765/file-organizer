import { NextResponse } from "next/server";

const HOSTED =
  "File actions run only on the Windows computer where you start this app. The hosted page shows the interface and does not read your files.";

export function windowsOnly(): NextResponse | null {
  if (process.platform === "win32") return null;
  return NextResponse.json({ success: false, error: HOSTED }, { status: 400 });
}
