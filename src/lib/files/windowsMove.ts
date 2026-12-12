import type { OrganizeTargetId } from "@/types/organizer";

const ALLOWED_FOLDERS = new Set([
  "منظم_صور",
  "منظم_مستندات",
  "منظم_فيديو",
  "منظم_صوت",
  "منظم_مضغوطات",
  "منظم_برامج",
  "منظم_اختصارات",
  "منظم_اخرى",
  "سلة_التطبيق",
]);

const KNOWN: { id: OrganizeTargetId; test: RegExp }[] = [
  { id: "downloads", test: /^(downloads|التنزيلات)$/i },
  { id: "documents", test: /^(documents|المستندات|my documents)$/i },
  { id: "pictures", test: /^(pictures|photos|الصور|my pictures)$/i },
  { id: "videos", test: /^(videos|الفيديو|my videos)$/i },
  { id: "music", test: /^(music|الموسيقى|my music)$/i },
  { id: "desktop", test: /^(desktop|سطح المكتب)$/i },
];

type Move = { from: string; folder: string };

let rootKind: OrganizeTargetId | "ask" = "ask";
let looseMoves: Move[] = [];

export function rememberHostedMoves(folderLabel: string, loose: Move[]) {
  rootKind = KNOWN.find((item) => item.test.test(folderLabel.trim()))?.id ?? "ask";
  looseMoves = loose.filter(safeMove);
}

export function hostedLooseCount() {
  return looseMoves.length;
}

function safeMove(move: Move): boolean {
  if (!ALLOWED_FOLDERS.has(move.folder)) return false;
  if (!move.from || move.from.length > 240) return false;
  if (/[\r\n\0]/.test(move.from) || move.from.includes("..") || move.from.includes(":") || move.from.includes("\\")) return false;
  return true;
}

function scriptFor(moves: Move[]): string {
  const payload = JSON.stringify(moves.filter(safeMove));
  return `
$ErrorActionPreference = "Stop"
$kind = "${rootKind}"
function Get-ChosenRoot([string]$kind) {
  switch ($kind) {
    "desktop" { return [Environment]::GetFolderPath("Desktop") }
    "documents" { return [Environment]::GetFolderPath("MyDocuments") }
    "pictures" { return [Environment]::GetFolderPath("MyPictures") }
    "videos" { return [Environment]::GetFolderPath("MyVideos") }
    "music" { return [Environment]::GetFolderPath("MyMusic") }
    "downloads" { return (New-Object -ComObject Shell.Application).NameSpace("shell:Downloads").Self.Path }
    default {
      Add-Type -AssemblyName System.Windows.Forms
      $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
      $dialog.Description = "Choose the same folder you scanned"
      if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { exit 1 }
      return $dialog.SelectedPath
    }
  }
}
$allowed = @(
  "منظم_صور","منظم_مستندات","منظم_فيديو","منظم_صوت","منظم_مضغوطات","منظم_برامج","منظم_اختصارات","منظم_اخرى","سلة_التطبيق"
)
$root = [IO.Path]::GetFullPath((Get-ChosenRoot $kind))
$rootPrefix = $root.TrimEnd([char]92) + [char]92
$moves = @'
${payload}
'@ | ConvertFrom-Json
$moved = 0
foreach ($item in @($moves)) {
  $folder = [string]$item.folder
  $relative = ([string]$item.from) -replace "/", ([string][char]92)
  if ($allowed -notcontains $folder) { continue }
  if ($relative -like "*..*" -or $relative -match '[:*?"<>|]') { continue }
  $from = [IO.Path]::GetFullPath((Join-Path $root $relative))
  if (-not $from.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) { continue }
  if (-not (Test-Path -LiteralPath $from -PathType Leaf)) { continue }
  $destDir = Join-Path $root $folder
  if (-not (Test-Path -LiteralPath $destDir)) { New-Item -ItemType Directory -Path $destDir | Out-Null }
  $leaf = Split-Path -Leaf $from
  $dest = Join-Path $destDir $leaf
  $index = 1
  while (Test-Path -LiteralPath $dest) {
    $base = [IO.Path]::GetFileNameWithoutExtension($leaf)
    $ext = [IO.Path]::GetExtension($leaf)
    $dest = Join-Path $destDir ("{0}_{1}{2}" -f $base, $index, $ext)
    $index++
  }
  Move-Item -LiteralPath $from -Destination $dest
  $moved++
}
Write-Host ("Moved " + $moved + " files inside " + $root)
Read-Host "Press Enter to close"
`.trim();
}

export function downloadWindowsMove(moves: Move[]): { count: number; command: string } {
  const safe = moves.filter(safeMove);
  const fileName = `move-files-${Date.now()}.txt`;
  const blob = new Blob(["\uFEFF" + scriptFor(safe)], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
  const command = `$src = Join-Path $env:USERPROFILE "Downloads\\${fileName}"; $dst = Join-Path $env:TEMP "move-files.ps1"; Copy-Item -LiteralPath $src -Destination $dst -Force; powershell -NoProfile -ExecutionPolicy Bypass -File $dst`;
  return { count: safe.length, command };
}

export function downloadLooseMoves(): { count: number; command: string } {
  return downloadWindowsMove(looseMoves);
}
