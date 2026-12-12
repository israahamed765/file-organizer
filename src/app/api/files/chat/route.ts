import { NextResponse } from "next/server";
import { answerComputerQuestion, sanitizeScan } from "@/lib/files/chat";
import { readDefenderStatus } from "@/lib/files/defender";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = String(body.message ?? "").trim();
    if (!message || message.length > 500) {
      return NextResponse.json({ success: false, error: "Write a short question" }, { status: 400 });
    }
    const locale = body.locale === "en" ? "en" : "ar";
    const scan = sanitizeScan(body.scan);
    const asksThreat = /فايروس|فيروس|virus|malware|هكر|هاكر|اختراق|hack|تعقب|تتبع|تجسس|spy|track/i.test(message);
    const defender = asksThreat ? await readDefenderStatus() : null;
    const reply = answerComputerQuestion(message, scan, locale, defender);
    return NextResponse.json({ success: true, reply });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Chat failed" },
      { status: 400 }
    );
  }
}
