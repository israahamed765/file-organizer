import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { movePath } from "@/lib/files/move";
import { resolveVirtualPath, getRootLabel, type RootId } from "./sandbox";

export type OrganizeTarget =
  | "desktop"
  | "downloads"
  | "pictures"
  | "documents"
  | "videos"
  | "music";

export type FileCategory =
  | "images"
  | "documents"
  | "videos"
  | "audio"
  | "archives"
  | "installers"
  | "shortcuts"
  | "other";

export interface OrganizeMove {
  fromVirtual: string;
  toVirtual: string;
  name: string;
  category: FileCategory;
  categoryFolder: string;
  size: number;
}

export interface OrganizePlan {
  target: OrganizeTarget;
  targetLabel: string;
  scanned: number;
  skippedFolders: number;
  moves: OrganizeMove[];
  summary: Record<FileCategory, number>;
  reportAr: string[];
  reportEn: string[];
}

export interface OrganizeResult {
  target: OrganizeTarget;
  moved: number;
  failed: { name: string; error: string }[];
  createdFolders: string[];
  reportAr: string[];
  reportEn: string[];
  moves: OrganizeMove[];
}

const CATEGORY_FOLDERS: Record<FileCategory, string> = {
  images: "منظم_صور",
  documents: "منظم_مستندات",
  videos: "منظم_فيديو",
  audio: "منظم_صوت",
  archives: "منظم_مضغوطات",
  installers: "منظم_برامج",
  shortcuts: "منظم_اختصارات",
  other: "منظم_اخرى",
};

const CATEGORY_LABEL_AR: Record<FileCategory, string> = {
  images: "صور",
  documents: "مستندات",
  videos: "فيديو",
  audio: "صوت",
  archives: "ملفات مضغوطة",
  installers: "برامج/مثبتات",
  shortcuts: "اختصارات",
  other: "أخرى",
};

const CATEGORY_LABEL_EN: Record<FileCategory, string> = {
  images: "Images",
  documents: "Documents",
  videos: "Videos",
  audio: "Audio",
  archives: "Archives",
  installers: "Installers",
  shortcuts: "Shortcuts",
  other: "Other",
};

export const ORGANIZER_DIR_NAMES = new Set(Object.values(CATEGORY_FOLDERS));

function emptySummary(): Record<FileCategory, number> {
  return {
    images: 0,
    documents: 0,
    videos: 0,
    audio: 0,
    archives: 0,
    installers: 0,
    shortcuts: 0,
    other: 0,
  };
}

export function classifyFile(name: string): FileCategory {
  const lower = name.toLowerCase();
  if (/\.lnk$/i.test(lower) || /\.url$/i.test(lower)) return "shortcuts";
  if (/\.(png|jpe?g|gif|webp|bmp|heic|heif|tiff?|raw|cr2|nef|svg|ico)$/i.test(lower)) return "images";
  if (/\.(pdf|docx?|xlsx?|pptx?|txt|md|rtf|odt|ods|csv|json|xml)$/i.test(lower)) return "documents";
  if (/\.(mp4|mkv|avi|mov|wmv|webm|m4v|flv)$/i.test(lower)) return "videos";
  if (/\.(mp3|wav|flac|aac|ogg|m4a|wma)$/i.test(lower)) return "audio";
  if (/\.(zip|rar|7z|tar|gz|bz2|xz)$/i.test(lower)) return "archives";
  if (/\.(exe|msi|msix|dmg|apk|deb|rpm)$/i.test(lower)) return "installers";
  return "other";
}

function uniqueDest(dir: string, fileName: string): string {
  const dest = path.join(dir, fileName);
  if (!fsSync.existsSync(dest)) return dest;
  const ext = path.extname(fileName);
  const base = path.basename(fileName, ext);
  let i = 1;
  while (fsSync.existsSync(path.join(dir, `${base}_${i}${ext}`))) i += 1;
  return path.join(dir, `${base}_${i}${ext}`);
}


export async function planOrganize(target: OrganizeTarget): Promise<OrganizePlan> {
  const { absolute, virtual } = resolveVirtualPath(target);
  const entries = await fs.readdir(absolute, { withFileTypes: true });
  const moves: OrganizeMove[] = [];
  const summary = emptySummary();
  let skippedFolders = 0;

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    if (ORGANIZER_DIR_NAMES.has(entry.name)) continue;

    if (entry.isDirectory()) {
      skippedFolders += 1;
      continue;
    }

    const category = classifyFile(entry.name);
    const folder = CATEGORY_FOLDERS[category];
    const fromVirtual = `${virtual}/${entry.name}`.replace(/\\/g, "/");
    const toVirtual = `${virtual}/${folder}/${entry.name}`.replace(/\\/g, "/");
    let size = 0;
    try {
      size = (await fs.stat(path.join(absolute, entry.name))).size;
    } catch {
      size = 0;
    }

    moves.push({
      fromVirtual,
      toVirtual,
      name: entry.name,
      category,
      categoryFolder: folder,
      size,
    });
    summary[category] += 1;
  }

  const label = getRootLabel(target);
  const reportAr: string[] = [
    `معاينة ترتيب: ${label}`,
    `ملفات سيتم نقلها: ${moves.length}`,
    `مجلدات تُركت كما هي: ${skippedFolders}`,
  ];
  const reportEn: string[] = [
    `Organize preview: ${label}`,
    `Files to move: ${moves.length}`,
    `Folders left untouched: ${skippedFolders}`,
  ];

  (Object.keys(summary) as FileCategory[]).forEach((cat) => {
    if (summary[cat] > 0) {
      reportAr.push(`• ${CATEGORY_LABEL_AR[cat]} ← ${summary[cat]} ملف → مجلد «${CATEGORY_FOLDERS[cat]}»`);
      reportEn.push(`• ${CATEGORY_LABEL_EN[cat]} ← ${summary[cat]} files → «${CATEGORY_FOLDERS[cat]}»`);
    }
  });

  if (!moves.length) {
    reportAr.push("لا يوجد ملفات مبعثرة تحتاج ترتيب في هذا المجلد.");
    reportEn.push("No loose files need organizing in this folder.");
  } else {
    reportAr.push("—— تفاصيل كل ملف (معاينة) ——");
    reportEn.push("—— Per-file details (preview) ——");
    for (const m of moves) {
      reportAr.push(`سينقل «${m.name}» من ${m.fromVirtual} → إلى ${m.toVirtual}`);
      reportEn.push(`Will move «${m.name}» from ${m.fromVirtual} → to ${m.toVirtual}`);
    }
  }

  return {
    target,
    targetLabel: label,
    scanned: entries.length,
    skippedFolders,
    moves,
    summary,
    reportAr,
    reportEn,
  };
}

export async function executeOrganize(target: OrganizeTarget): Promise<OrganizeResult> {
  const plan = await planOrganize(target);
  const { absolute, virtual } = resolveVirtualPath(target);
  const createdFolders = new Set<string>();
  const failed: { name: string; error: string }[] = [];
  let moved = 0;
  const doneMoves: OrganizeMove[] = [];

  for (const m of plan.moves) {
    const fromAbs = path.join(absolute, m.name);
    const folderAbs = path.join(absolute, m.categoryFolder);
    try {
      if (!fsSync.existsSync(folderAbs)) {
        await fs.mkdir(folderAbs, { recursive: true });
        createdFolders.add(m.categoryFolder);
      }
      const destAbs = uniqueDest(folderAbs, m.name);
      const finalName = path.basename(destAbs);
      await movePath(fromAbs, destAbs);
      moved += 1;
      doneMoves.push({
        ...m,
        name: finalName,
        toVirtual: `${virtual}/${m.categoryFolder}/${finalName}`.replace(/\\/g, "/"),
      });
    } catch (e) {
      failed.push({
        name: m.name,
        error: e instanceof Error ? e.message : "move failed",
      });
    }
  }

  const reportAr: string[] = [
    `تم ترتيب: ${getRootLabel(target)}`,
    `نُقل بنجاح: ${moved} ملف`,
    `فشل: ${failed.length}`,
  ];
  const reportEn: string[] = [
    `Organized: ${getRootLabel(target)}`,
    `Moved successfully: ${moved} files`,
    `Failed: ${failed.length}`,
  ];

  if (createdFolders.size) {
    reportAr.push(`مجلدات أُنشئت: ${[...createdFolders].join("، ")}`);
    reportEn.push(`Folders created: ${[...createdFolders].join(", ")}`);
  }

  const byCat = emptySummary();
  for (const m of doneMoves) byCat[m.category] += 1;
  (Object.keys(byCat) as FileCategory[]).forEach((cat) => {
    if (byCat[cat] > 0) {
      reportAr.push(`• نقل ${byCat[cat]} ${CATEGORY_LABEL_AR[cat]} → «${CATEGORY_FOLDERS[cat]}»`);
      reportEn.push(`• Moved ${byCat[cat]} ${CATEGORY_LABEL_EN[cat]} → «${CATEGORY_FOLDERS[cat]}»`);
    }
  });

  for (const f of failed.slice(0, 8)) {
    reportAr.push(`✗ لم يُنقل «${f.name}»: ${f.error}`);
    reportEn.push(`✗ Failed «${f.name}»: ${f.error}`);
  }

  if (doneMoves.length) {
    reportAr.push("—— تفاصيل كل ملف ——");
    reportEn.push("—— Per-file details ——");
    for (const m of doneMoves) {
      reportAr.push(`نقل «${m.name}» من ${m.fromVirtual} → إلى ${m.toVirtual} (${CATEGORY_LABEL_AR[m.category]})`);
      reportEn.push(`Moved «${m.name}» from ${m.fromVirtual} → to ${m.toVirtual} (${CATEGORY_LABEL_EN[m.category]})`);
    }
  }

  return {
    target,
    moved,
    failed,
    createdFolders: [...createdFolders],
    reportAr,
    reportEn,
    moves: doneMoves,
  };
}

export function isOrganizeTarget(v: string): v is OrganizeTarget {
  return v === "desktop" || v === "downloads" || v === "pictures";
}

export type { RootId };
