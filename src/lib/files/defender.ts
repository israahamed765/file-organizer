import { execFile, spawn } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export interface DefenderStatus {
  available: boolean;
  realtime: boolean | null;
  antivirus: boolean | null;
  quickScanAge: number | null;
}

export interface DefenderThreat {
  name: string;
  detectedAt: string | null;
}

async function runPowerShell(command: string, timeout = 12000): Promise<{ ok: true; text: string } | { ok: false }> {
  if (process.platform !== "win32") return { ok: false };
  try {
    const { stdout } = await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", command],
      { timeout, windowsHide: true, encoding: "utf8" }
    );
    return { ok: true, text: String(stdout).trim() };
  } catch {
    return { ok: false };
  }
}

function scanAge(value: unknown): number | null {
  const age = Number(value);
  return Number.isFinite(age) && age >= 0 && age < 3650 ? age : null;
}

export async function readDefenderStatus(): Promise<DefenderStatus> {
  const empty: DefenderStatus = { available: false, realtime: null, antivirus: null, quickScanAge: null };
  const raw = await runPowerShell(
    "Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled,AntivirusEnabled,QuickScanAge | ConvertTo-Json -Compress",
    25000
  );
  if (!raw.ok || !raw.text) return empty;
  try {
    const data = JSON.parse(raw.text) as {
      RealTimeProtectionEnabled?: boolean;
      AntivirusEnabled?: boolean;
      QuickScanAge?: number;
    };
    return {
      available: true,
      realtime: Boolean(data.RealTimeProtectionEnabled),
      antivirus: Boolean(data.AntivirusEnabled),
      quickScanAge: scanAge(data.QuickScanAge),
    };
  } catch {
    return empty;
  }
}

export async function readThreatDetections(): Promise<DefenderThreat[] | null> {
  const raw = await runPowerShell(
    "@(Get-MpThreatDetection | Sort-Object InitialDetectionTime -Descending | Select-Object -First 6 ThreatName,InitialDetectionTime) | ConvertTo-Json -Compress",
    25000
  );
  if (!raw.ok) return null;
  if (!raw.text) return [];
  try {
    const parsed = JSON.parse(raw.text) as { ThreatName?: string; InitialDetectionTime?: string } | { ThreatName?: string; InitialDetectionTime?: string }[];
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows
      .map((row) => ({
        name: String(row.ThreatName ?? "").replace(/[\r\n]/g, " ").slice(0, 120),
        detectedAt: row.InitialDetectionTime ? String(row.InitialDetectionTime) : null,
      }))
      .filter((row) => row.name);
  } catch {
    return [];
  }
}

export interface StartupApp {
  name: string;
  place: "user" | "machine" | "folder";
}

export async function readStartupApps(): Promise<StartupApp[] | null> {
  const raw = await runPowerShell(`
    $out = @()
    foreach ($reg in @(
      @{ path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; place = 'user' },
      @{ path = 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'; place = 'machine' }
    )) {
      $item = Get-ItemProperty $reg.path -ErrorAction SilentlyContinue
      if ($item) {
        $item.PSObject.Properties | Where-Object { $_.Name -notlike 'PS*' } | ForEach-Object {
          $out += [pscustomobject]@{ name = [string]$_.Name; place = $reg.place }
        }
      }
    }
    $startup = [Environment]::GetFolderPath('Startup')
    if ($startup) {
      Get-ChildItem -LiteralPath $startup -ErrorAction SilentlyContinue | ForEach-Object {
        $out += [pscustomobject]@{ name = $_.Name; place = 'folder' }
      }
    }
    if (-not $out.Count) { '[]' } else { @($out | Select-Object -First 12) | ConvertTo-Json -Compress }
  `, 25000);
  if (!raw.ok) return null;
  if (!raw.text) return [];
  try {
    const parsed = JSON.parse(raw.text) as StartupApp | StartupApp[];
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows
      .map((row): StartupApp => ({
        name: String(row.name ?? "").replace(/[\r\n]/g, " ").slice(0, 80),
        place: row.place === "machine" || row.place === "folder" ? row.place : "user",
      }))
      .filter((row) => row.name);
  } catch {
    return [];
  }
}

export async function readTempBytes(): Promise<number | null> {
  const raw = await runPowerShell(
    "$sum = (Get-ChildItem -LiteralPath $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; [int64]$sum",
    30000
  );
  if (!raw.ok || !raw.text) return null;
  const size = Number(raw.text);
  return Number.isFinite(size) && size >= 0 ? size : null;
}

export function startQuickScan(): boolean {
  if (process.platform !== "win32") return false;
  try {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", "Start-MpScan -ScanType QuickScan"],
      { detached: true, windowsHide: true, stdio: "ignore" }
    );
    child.unref();
    return true;
  } catch {
    return false;
  }
}
