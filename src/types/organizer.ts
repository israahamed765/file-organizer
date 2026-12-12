export type OrganizeTargetId =
  | "desktop"
  | "downloads"
  | "pictures"
  | "documents"
  | "videos"
  | "music";

export type Advice = "delete" | "keep" | "review";

export type SuggestionKind =
  | "junk"
  | "suspicious"
  | "old-installer"
  | "duplicate"
  | "empty"
  | "unused-personal"
  | "unused";

export interface FileSuggestion {
  virtualPath: string;
  name: string;
  root: OrganizeTargetId;
  size: number;
  modifiedAt: string;
  ageDays: number;
  kind: SuggestionKind;
  advice: Advice;
  reasonAr: string;
  reasonEn: string;
}

export interface OrganizePreview {
  target: OrganizeTargetId;
  moves: number;
  summary: { category: string; count: number }[];
  preview?: { name: string; folder: string; category: string }[];
}

export interface ScanFileBrief {
  name: string;
  root: OrganizeTargetId;
  size: number;
  ageDays: number;
}

export interface ScanInventory {
  largestFiles: ScanFileBrief[];
  largestFolders: { place: string; root: OrganizeTargetId; size: number }[];
  oldCompressed: ScanFileBrief[];
  oldInstallers: ScanFileBrief[];
  copyNames: ScanFileBrief[];
  counts: { pdf: number; images: number; code: number; archives: number; installers: number };
  downloadExecutables: ScanFileBrief[];
  doubleExtensions: ScanFileBrief[];
  devFolders: { name: string; root: OrganizeTargetId; ageDays: number; place: string; size: number; partial: boolean; unmeasured?: boolean }[];
}

export interface ScanResult {
  suggestions: FileSuggestion[];
  plans: OrganizePreview[];
  scannedFiles: number;
  truncated: boolean;
  folderCounts?: Record<string, number>;
  inventory?: ScanInventory;
}

export interface ProtectReport {
  defenderAvailable: boolean;
  realtime: boolean | null;
  antivirus: boolean | null;
  quickScanAge: number | null;
  threats: { name: string; detectedAt: string | null }[] | null;
  suspicious: { name: string; root: OrganizeTargetId; ageDays: number }[];
  scannedFiles: number;
  startup: { name: string; place: "user" | "machine" | "folder" }[] | null;
  tempBytes: number | null;
}

export interface RecycleEntry {
  id: string;
  name: string;
  originalVirtualPath: string;
  deletedAt: string;
  size: number;
  daysLeft: number;
}
