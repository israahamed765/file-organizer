import type { Advice, FileSuggestion, OrganizeTargetId, ScanFileBrief, ScanInventory, ScanResult, SuggestionKind } from "@/types/organizer";
import type { DefenderStatus } from "@/lib/files/defender";
import { formatBytes } from "@/lib/utils";

type Locale = "ar" | "en";
type Intent = "threat" | "forgotten" | "places" | "delete" | "largest" | "oldbins" | "copies" | "dev" | "summary" | "downloads" | "double" | "help";

const ROOTS = new Set<OrganizeTargetId>(["desktop", "downloads", "pictures", "documents", "videos", "music"]);
const KINDS = new Set<SuggestionKind>(["junk", "suspicious", "old-installer", "duplicate", "empty", "unused-personal", "unused"]);
const ADVICES = new Set<Advice>(["delete", "keep", "review"]);

const FOLDER: Record<Locale, Record<string, string>> = {
  ar: {
    desktop: "سطح المكتب",
    downloads: "التنزيلات",
    documents: "المستندات",
    pictures: "الصور",
    videos: "الفيديو",
    music: "الموسيقى",
  },
  en: {
    desktop: "Desktop",
    downloads: "Downloads",
    documents: "Documents",
    pictures: "Pictures",
    videos: "Videos",
    music: "Music",
  },
};

function folderName(locale: Locale, root: string): string {
  return FOLDER[locale][root] ?? root;
}

function isSuggestion(value: unknown): value is FileSuggestion {
  if (!value || typeof value !== "object") return false;
  const item = value as FileSuggestion;
  return (
    typeof item.name === "string" &&
    item.name.length > 0 &&
    item.name.length < 180 &&
    ROOTS.has(item.root) &&
    KINDS.has(item.kind) &&
    ADVICES.has(item.advice) &&
    typeof item.size === "number" &&
    typeof item.ageDays === "number"
  );
}

export function sanitizeScan(input: unknown): ScanResult | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as ScanResult;
  if (!Array.isArray(raw.suggestions)) return null;
  const suggestions = raw.suggestions.filter(isSuggestion).slice(0, 300);
  const plans = Array.isArray(raw.plans)
    ? raw.plans
        .filter((plan) => plan && ROOTS.has(plan.target) && typeof plan.moves === "number")
        .slice(0, 8)
        .map((plan) => ({
          target: plan.target,
          moves: plan.moves,
          summary: Array.isArray(plan.summary) ? plan.summary.slice(0, 12) : [],
        }))
    : [];
  return {
    suggestions,
    plans,
    scannedFiles: Number(raw.scannedFiles) || suggestions.length,
    truncated: Boolean(raw.truncated),
    inventory: isInventory(raw.inventory) ? raw.inventory : undefined,
  };
}

function isInventory(value: unknown): value is ScanInventory {
  if (!value || typeof value !== "object") return false;
  const item = value as ScanInventory;
  return Array.isArray(item.largestFiles) && item.counts && typeof item.counts.pdf === "number";
}

function detectIntent(message: string): Intent {
  const q = message.toLowerCase();
  if (/احذف|انقل.*سلة|delete|recycle/.test(q)) return "delete";
  if (/أكبر|مساحة|استهلاك|largest|storage/.test(q)) return "largest";
  if (/ملخص|كم ملف|كم صورة|how many/.test(q)) return "summary";
  if (/node_modules|\.venv|مشاريع برمجية|developer|build/.test(q)) return "dev";
  if (/مكرر|copy|\(1\)|\(2\)|duplicate name/.test(q)) return "copies";
  if (/مزدوج|pdf\.exe|غريب/.test(q)) return "double";
  if (/(تنزيلات|downloads)/.test(q) && /(ps1|bat|vbs|\.exe|سكربت|تنفيذ)/.test(q)) return "downloads";
  if (/مضغوط|zip|rar|تثبيت|msi|3 شهور|ثلاثة شهور|ثلاث شهور/.test(q)) return "oldbins";
  if (/فايروس|فيروس|virus|malware|هكر|هاكر|اختراق|hack|تعقب|تتبع|تجسس|spy|track/.test(q)) return "threat";
  if (/منسي|منتبه|نسيت|مش منتبه|forgot|unnoticed|مش مستعمل/.test(q)) return "forgotten";
  if (/مكان|ما فتحت|ما فتحته|مجلد|وين موجود|unopened|haven't opened|have not opened/.test(q)) return "places";
  return "help";
}

function briefLine(locale: Locale, item: ScanFileBrief): string {
  const age = locale === "ar" ? `من ${item.ageDays} يوم` : `${item.ageDays} days ago`;
  return `• ${item.name} — ${folderName(locale, item.root)} — ${formatBytes(item.size)} — ${age}`;
}

function needScan(locale: Locale): string {
  return locale === "ar"
    ? "اضغط «افحص» أولاً حتى أجاوب من الملفات اللي انشفت، مو من تخمين."
    : "Press Scan first so I answer from the files that were seen, not from a guess.";
}

function fileLine(locale: Locale, item: FileSuggestion): string {
  const age = locale === "ar" ? `آخر تعديل من ${item.ageDays} يوم` : `last edit ${item.ageDays} days ago`;
  return `• ${item.name} — ${folderName(locale, item.root)} — ${formatBytes(item.size)} — ${age}`;
}

function scannedFolders(locale: Locale, scan: ScanResult): string {
  const ids = scan.plans.length ? scan.plans.map((plan) => plan.target) : [...new Set(scan.suggestions.map((item) => item.root))];
  if (!ids.length) return locale === "ar" ? "المجلدات اللي اخترتها" : "the folders you selected";
  return ids.map((id) => folderName(locale, id)).join(locale === "ar" ? "، " : ", ");
}

function defenderLines(locale: Locale, defender: DefenderStatus | null): string[] {
  if (!defender?.available) {
    return [
      locale === "ar"
        ? "ما قدرت أقرأ حالة أمن ويندوز من هالجهاز."
        : "I could not read Windows Security status on this computer.",
    ];
  }
  const lines: string[] = [];
  if (defender.realtime) {
    lines.push(locale === "ar" ? "حماية ويندوز الفورية شغالة." : "Windows real-time protection is on.");
  } else {
    lines.push(
      locale === "ar"
        ? "حماية ويندوز الفورية موقفة. شغّلها من تطبيق أمن ويندوز."
        : "Windows real-time protection is off. Turn it on in the Windows Security app."
    );
  }
  if (defender.quickScanAge !== null) {
    lines.push(
      locale === "ar"
        ? `آخر فحص سريع من حماية ويندوز كان من ${defender.quickScanAge} يوم.`
        : `The last Windows quick scan was ${defender.quickScanAge} days ago.`
    );
  }
  return lines;
}

function threatReply(locale: Locale, scan: ScanResult | null, defender: DefenderStatus | null): string {
  const lines: string[] = [];
  if (locale === "ar") {
    lines.push("ما بقدر أثبت إن الجهاز مخترق أو سليم. هالحكي مبني على شكل الملفات وعلى حالة حماية ويندوز، مو على فحص فيروسات كامل.");
  } else {
    lines.push("I cannot prove this computer is hacked or clean. This note uses file shapes and Windows Security status, not a full virus scan.");
  }
  lines.push(...defenderLines(locale, defender));

  if (!scan) {
    lines.push(
      locale === "ar"
        ? "اضغط «افحص» حتى أشوف الملفات المنسية واللي شكلها غريب على سطح المكتب والتنزيلات."
        : "Press Scan so I can look at forgotten and odd-looking files on the Desktop and in Downloads."
    );
    return lines.join("\n");
  }

  const suspicious = scan.suggestions.filter((item) => item.kind === "suspicious");
  const installers = scan.suggestions.filter((item) => item.kind === "old-installer");
  if (locale === "ar") {
    lines.push(`تفحصت ${scan.scannedFiles} ملف في ${scannedFolders(locale, scan)}.`);
    if (suspicious.length) {
      lines.push(`في ${suspicious.length} ملف شكلهم سكربت أو امتداد غريب. إذا أنت كاتبهم خلّيهم. إذا نازلين من الإنترنت وما بتعرف مصدرهم، لا تشغّلهم.`);
      lines.push(...suspicious.slice(0, 6).map((item) => fileLine(locale, item)));
    } else {
      lines.push("بالملفات اللي انفحصت ما طلع سكربت ولا امتداد مزدوج.");
    }
    if (installers.length) {
      lines.push(`في ${installers.length} مثبت قديم. هاد بقايا تنصيب، مو دليل اختراق.`);
    }
    lines.push("لفحص فيروسات حقيقي افتح تطبيق أمن ويندوز واعمل فحص. الشات ما بحذف ملفات لحاله.");
  } else {
    lines.push(`I checked ${scan.scannedFiles} files in ${scannedFolders(locale, scan)}.`);
    if (suspicious.length) {
      lines.push(`${suspicious.length} files look like scripts or odd extensions. Keep them if you wrote them. If they came from the internet and you do not know the source, do not run them.`);
      lines.push(...suspicious.slice(0, 6).map((item) => fileLine(locale, item)));
    } else {
      lines.push("The scanned files did not include a script or a double extension.");
    }
    if (installers.length) {
      lines.push(`${installers.length} old installers are leftovers from setup, not a sign of a break-in.`);
    }
    lines.push("For a real virus scan, open the Windows Security app and run a scan. This chat does not delete files on its own.");
  }
  if (scan.truncated) {
    lines.push(
      locale === "ar"
        ? "الفحص وقف بدري، فهاي عيّنة من المجلدات المختارة مش كل الجهاز."
        : "The scan stopped early, so this is a sample of the selected folders, not the whole computer."
    );
  }
  return lines.join("\n");
}

function forgottenReply(locale: Locale, scan: ScanResult | null): string {
  if (!scan) {
    return locale === "ar"
      ? "لسا ما في فحص. اضغط «افحص» وبعدين اسألني، وبحكيلك عن الملفات الكبيرة والقديمة اللي شكلها منسي."
      : "There is no scan yet. Press Scan, then ask again, and I will point out large or old files that look forgotten.";
  }
  const forgotten = scan.suggestions
    .filter((item) => item.advice !== "keep" && item.kind !== "suspicious")
    .sort((a, b) => b.size - a.size);
  const personal = scan.suggestions.filter((item) => item.advice === "keep");
  const lines: string[] = [];
  if (locale === "ar") {
    lines.push(`من ${scan.scannedFiles} ملف في ${scannedFolders(locale, scan)}، هاي أبرز الأشياء اللي ممكن تكون مش منتبه إلها:`);
    if (!forgotten.length) lines.push("ما لقيت ملفات مؤقتة أو مثبتات قديمة أو نسخ مكررة بالمجلدات المفحوصة.");
    else lines.push(...forgotten.slice(0, 6).map((item) => fileLine(locale, item)));
    if (personal.length) lines.push(`في ${personal.length} ملف شخصي قديم. اقتراحي تخلّيهم إلا إذا أنت متأكد إنك ما بدك إياهم.`);
    lines.push("المستندات والصور ما بتنفحص إلا إذا فعّلتهم فوق.");
  } else {
    lines.push(`From ${scan.scannedFiles} files in ${scannedFolders(locale, scan)}, these are the clearest things you might have missed:`);
    if (!forgotten.length) lines.push("I did not find temp files, old installers, or duplicates in the scanned folders.");
    else lines.push(...forgotten.slice(0, 6).map((item) => fileLine(locale, item)));
    if (personal.length) lines.push(`${personal.length} old personal files are marked keep unless you are sure you do not want them.`);
    lines.push("Documents and pictures are skipped until you turn those folders on.");
  }
  return lines.join("\n");
}

function placesReply(locale: Locale, scan: ScanResult | null): string {
  if (!scan) {
    return locale === "ar"
      ? "اضغط «افحص» أولاً. بعد الفحص بحكيلك وين أقدم الملفات، ضمن سطح المكتب والتنزيلات والمجلدات اللي فعّلتها. ما بدخل على مجلدات ويندوز ولا البرامج."
      : "Press Scan first. After that I can say where the oldest files are, inside the Desktop, Downloads, and any folders you turned on. I do not open Windows or program folders.";
  }
  const byRoot = new Map<string, FileSuggestion[]>();
  for (const item of scan.suggestions) {
    const list = byRoot.get(item.root) ?? [];
    list.push(item);
    byRoot.set(item.root, list);
  }
  const lines: string[] = [];
  if (locale === "ar") {
    lines.push(`شفت ${scan.scannedFiles} ملف في ${scannedFolders(locale, scan)}. العمق مجلدين بس، ومجلدات ويندوز والبرامج برا الفحص.`);
    if (!byRoot.size) lines.push("ما طلع إشي قديم أو غريب جوا هالمجلدات.");
    for (const [root, items] of byRoot) {
      const oldest = [...items].sort((a, b) => b.ageDays - a.ageDays)[0];
      lines.push(`• ${folderName(locale, root)}: ${items.length} ملاحظة، أقدمها «${oldest.name}» من ${oldest.ageDays} يوم.`);
    }
    lines.push("إذا في مجلد ثاني بدك إياه، فعّله من فوق واعمل فحص من جديد.");
  } else {
    lines.push(`I saw ${scan.scannedFiles} files in ${scannedFolders(locale, scan)}. Depth is two folders, and Windows and program folders stay out of the scan.`);
    if (!byRoot.size) lines.push("Nothing old or odd showed up in these folders.");
    for (const [root, items] of byRoot) {
      const oldest = [...items].sort((a, b) => b.ageDays - a.ageDays)[0];
      lines.push(`• ${folderName(locale, root)}: ${items.length} notes, oldest is “${oldest.name}” from ${oldest.ageDays} days ago.`);
    }
    lines.push("Turn on another folder above and scan again if you want that place included.");
  }
  return lines.join("\n");
}

function inventoryReply(locale: Locale, scan: ScanResult | null, write: (inventory: ScanInventory) => string): string {
  if (!scan?.inventory) return needScan(locale);
  const text = write(scan.inventory);
  if (!scan.truncated) return text;
  const note = locale === "ar" ? "\nالفحص وقف عند حد الملفات، فهاي عيّنة مو كل القرص." : "\nThe scan stopped at the file limit, so this is a sample, not the whole disk.";
  return text + note;
}

function largestReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    const files = inventory.largestFiles.map((item) => briefLine(locale, item));
    const folders = inventory.largestFolders.map(
      (item) => `• ${item.place} — ${formatBytes(item.size)}`
    );
    if (locale === "ar") {
      return [
        "أكبر 5 ملفات على سطح المكتب والتنزيلات:",
        ...(files.length ? files : ["ما في ملفات."]),
        "أكبر المجلدات حسب مجموع الملفات اللي انفحصت جواتها لعمق مجلدين:",
        ...(folders.length ? folders : ["ما في مجلدات فيها ملفات ضمن هالعمق."]),
      ].join("\n");
    }
    return [
      "Largest 5 files on the Desktop and in Downloads:",
      ...(files.length ? files : ["No files."]),
      "Largest folders by the files scanned inside them, two levels deep:",
      ...(folders.length ? folders : ["No folders with files at this depth."]),
    ].join("\n");
  });
}

function oldBinsReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    const packed = inventory.oldCompressed.map((item) => briefLine(locale, item));
    const installers = inventory.oldInstallers.map((item) => briefLine(locale, item));
    if (locale === "ar") {
      return [
        packed.length ? `ملفات مضغوطة أقدم من 90 يوم:\n${packed.join("\n")}` : "ما في ZIP أو RAR أقدم من 90 يوم ضمن الفحص.",
        installers.length ? `مثبتات أقدم من 90 يوم:\n${installers.join("\n")}` : "ما في EXE أو MSI أقدم من 90 يوم ضمن الفحص.",
      ].join("\n");
    }
    return [
      packed.length ? `Archives older than 90 days:\n${packed.join("\n")}` : "No ZIP or RAR older than 90 days in the scan.",
      installers.length ? `Installers older than 90 days:\n${installers.join("\n")}` : "No EXE or MSI older than 90 days in the scan.",
    ].join("\n");
  });
}

function copiesReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    if (!inventory.copyNames.length) {
      return locale === "ar"
        ? "ما لقيت أسماء فيها copy أو (1) أو (2) أو «نسخة»."
        : "No names containing copy, (1), (2), or نسخة.";
    }
    const lines = inventory.copyNames.map((item) => briefLine(locale, item));
    return locale === "ar"
      ? `أسماء شكلها نسخ:\n${lines.join("\n")}`
      : `Names that look like copies:\n${lines.join("\n")}`;
  });
}

function devReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    if (!inventory.devFolders.length) {
      return locale === "ar"
        ? "ما شفت node_modules أو .venv أو build ضمن عمق مجلدين. الفحص ما بيدخل جوا هالمجلدات عشان ما يعلق."
        : "No node_modules, .venv, or build folders within two levels. The scan does not enter them, so it stays fast.";
    }
    const lines = inventory.devFolders.map((item) => {
      const size = item.unmeasured
        ? locale === "ar"
          ? "الحجم ما انحسب بهالفحص"
          : "size was not measured in this scan"
        : item.partial
          ? locale === "ar"
            ? `على الأقل ${formatBytes(item.size)}`
            : `at least ${formatBytes(item.size)}`
          : formatBytes(item.size);
      const age = locale === "ar" ? `من ${item.ageDays} يوم` : `${item.ageDays} days ago`;
      return `• ${item.name} — ${item.place} — ${size} — ${age}`;
    });
    return locale === "ar"
      ? `مجلدات بناء أو مكتبات. الكود المصدري ما انمس:\n${lines.join("\n")}`
      : `Build or library folders. Source code was left untouched:\n${lines.join("\n")}`;
  });
}

function summaryReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    const c = inventory.counts;
    return locale === "ar"
      ? `من ${scan?.scannedFiles ?? 0} ملف: PDF ${c.pdf}، صور ${c.images}، ملفات برمجية ${c.code}، مضغوطات ${c.archives}، مثبتات ${c.installers}.`
      : `Of ${scan?.scannedFiles ?? 0} files: PDF ${c.pdf}, images ${c.images}, code ${c.code}, archives ${c.archives}, installers ${c.installers}.`;
  });
}

function downloadsReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    if (!inventory.downloadExecutables.length) {
      return locale === "ar"
        ? "ما في EXE أو MSI أو PS1 أو BAT أو VBS جوا التنزيلات ضمن الفحص."
        : "No EXE, MSI, PS1, BAT, or VBS files in Downloads within the scan.";
    }
    const lines = inventory.downloadExecutables.map((item) => briefLine(locale, item));
    return locale === "ar"
      ? `ملفات تنفيذية أو سكربتات في التنزيلات:\n${lines.join("\n")}\nإذا ما بتعرف مصدرها لا تشغّلها.`
      : `Executables or scripts in Downloads:\n${lines.join("\n")}\nDo not run them if you do not know the source.`;
  });
}

function doubleReply(locale: Locale, scan: ScanResult | null): string {
  return inventoryReply(locale, scan, (inventory) => {
    if (!inventory.doubleExtensions.length) {
      return locale === "ar"
        ? "ما في ملف بامتداد مزدوج مثل invoice.pdf.exe ضمن الفحص."
        : "No double extension such as invoice.pdf.exe in the scan.";
    }
    const lines = inventory.doubleExtensions.map((item) => briefLine(locale, item));
    return locale === "ar"
      ? `امتداد مزدوج:\n${lines.join("\n")}\nلا تشغّل هالملفات إذا ما أنت منزلها بقصد.`
      : `Double extensions:\n${lines.join("\n")}\nDo not run these if you did not download them on purpose.`;
  });
}

export function answerComputerQuestion(
  message: string,
  scan: ScanResult | null,
  locale: Locale,
  defender: DefenderStatus | null
): string {
  const intent = detectIntent(message);
  if (intent === "delete") {
    return locale === "ar"
      ? "الحذف ما بيصير من الشات. علّم الملفات تحت في «شو ينحذف» وبعدين أكّد نقلهم للسلة. بتقدر ترجّعهم منها."
      : "Deletion does not happen from the chat. Tick the files under the suggestions, then confirm moving them to the recycle bin. You can restore them from there.";
  }
  if (intent === "largest") return largestReply(locale, scan);
  if (intent === "oldbins") return oldBinsReply(locale, scan);
  if (intent === "copies") return copiesReply(locale, scan);
  if (intent === "dev") return devReply(locale, scan);
  if (intent === "summary") return summaryReply(locale, scan);
  if (intent === "downloads") return downloadsReply(locale, scan);
  if (intent === "double") return doubleReply(locale, scan);
  if (intent === "threat") return threatReply(locale, scan, defender);
  if (intent === "forgotten") return forgottenReply(locale, scan);
  if (intent === "places") return placesReply(locale, scan);
  return locale === "ar"
    ? "احكي معي عن جهازك بهالأسئلة: في إشي مش منتبه إله؟ في ملفات بمكان ما فتحته؟ في فايروس أو تعقب أو اختراق؟ الجواب من فحص المجلدات اللي بتختارها، ومن حالة حماية ويندوز. ما بحذف إشي إلا أنت من قائمة الاقتراحات."
    : "Ask me about this computer: something you have not noticed, files in a place you have not opened, or a virus, tracking, or a break-in. Answers come from the folders you scan and from Windows Security status. Nothing is deleted unless you confirm it in the suggestion list.";
}
