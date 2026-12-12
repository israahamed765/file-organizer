import { readDefenderStatus, readStartupApps, readTempBytes, readThreatDetections } from "@/lib/files/defender";
import { scanFolders } from "@/lib/files/suggestions";
import type { FileSuggestion, ProtectReport } from "@/types/organizer";

function uniqueSuspicious(suggestions: FileSuggestion[]): ProtectReport["suspicious"] {
  const seen = new Set<string>();
  const rows: ProtectReport["suspicious"] = [];
  for (const item of suggestions) {
    if (item.kind !== "suspicious") continue;
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ name: item.name, root: item.root, ageDays: item.ageDays });
    if (rows.length === 8) break;
  }
  return rows;
}

export async function runProtectScan(): Promise<ProtectReport> {
  const [status, threats, startup, tempBytes] = await Promise.all([
    readDefenderStatus(),
    readThreatDetections(),
    readStartupApps(),
    readTempBytes(),
  ]);
  const scan = await scanFolders(["desktop", "downloads"]);

  return {
    defenderAvailable: status.available,
    realtime: status.realtime,
    antivirus: status.antivirus,
    quickScanAge: status.quickScanAge,
    threats,
    suspicious: uniqueSuspicious(scan.suggestions),
    scannedFiles: scan.scannedFiles,
    startup,
    tempBytes,
  };
}
