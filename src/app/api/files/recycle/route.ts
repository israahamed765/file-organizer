import { NextResponse } from "next/server";
import { windowsOnly } from "@/lib/files/platform";
import { daysUntilPurge, listRecycleBin, purgeFromRecycle, restoreFromRecycle } from "@/lib/files/recycle";

export const dynamic = "force-dynamic";

export async function GET() {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const items = await listRecycleBin();
    return NextResponse.json({
      success: true,
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        originalVirtualPath: item.originalVirtualPath,
        deletedAt: item.deletedAt,
        size: item.size,
        daysLeft: daysUntilPurge(item.deletedAt),
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Failed to list recycle bin" },
      { status: 400 }
    );
  }
}

export async function POST(request: Request) {
  const blocked = windowsOnly();
  if (blocked) return blocked;
  try {
    const body = await request.json();
    if (body.confirmed !== true) {
      return NextResponse.json({ success: false, error: "Confirmation required" }, { status: 400 });
    }
    const id = String(body.id ?? "");
    if (!id) return NextResponse.json({ success: false, error: "id required" }, { status: 400 });

    if (body.action === "restore") {
      const result = await restoreFromRecycle(id);
      return NextResponse.json({ success: true, ...result });
    }
    if (body.action === "purge") {
      await purgeFromRecycle(id);
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : "Recycle action failed" },
      { status: 400 }
    );
  }
}
