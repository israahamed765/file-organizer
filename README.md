# File Organizer

A Windows app that sorts personal files into folders and only suggests what to delete. Nothing is removed until you confirm, and a delete goes to an in-app recycle bin first.

![Home](docs/images/home.png)

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![Next.js](https://img.shields.io/badge/Next.js-15-000000)
![Platform](https://img.shields.io/badge/File%20actions-Windows-0078D6)

[Repository](https://github.com/israahamed765/file-organizer) · [Live demo](https://file-organizer-smoky.vercel.app)

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Demo](#demo)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Results and Performance](#results-and-performance)
- [Design Decisions](#design-decisions)
- [Challenges and Lessons Learned](#challenges-and-lessons-learned)
- [Roadmap](#roadmap)
- [License](#license)
- [Author](#author)

## Overview

**The problem:** Personal folders fill up with installers, copies, and loose files. A cleanup tool that deletes on its own, or that calls every odd file a virus, is not safe to trust.

**The solution:** The app scans only the personal folders you turn on. It previews where pictures and PDFs will move, suggests what looks unused, and waits for a yes before it moves or deletes anything. Windows Security stays the virus scanner. The chat answers from that scan, and it does not delete files.

**My role:** Solo project. I designed the safe folder limits, the confirm-then-recycle delete flow, the scan-grounded chat, and the storage page.

## Key Features

- **Sort with a preview:** Loose files are grouped by type, and pictures and PDFs are listed before anything moves.
- **Delete only after confirmation:** A delete moves the file into the app recycle bin. Permanent delete stays closed for 7 days.
- **Suggestions, not a virus verdict:** Old installers, copy-like names, and odd extensions are labeled. Personal files default to keep.
- **Storage page:** Disk used and free come from Windows. Category and folder sizes come from the personal folders that were actually read.

## Demo

The screenshot above is the home screen while a scan is running.

**Try it:** Open the live demo, press Scan, and choose a folder. After you confirm a sort or a delete, the page downloads `move-files.ps1`. Run that file in PowerShell on the same Windows PC and it moves those files. Chrome blocks a website from editing Desktop directly, so the move happens when that command runs. The local Windows app moves files itself after confirmation, without the extra command.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript |
| Backend | Next.js route handlers |
| Frontend | React 19, Next.js 15, Tailwind CSS |
| File access | Node.js `fs` on the same Windows machine |
| Virus status | Read-only Windows Security (`Get-MpComputerStatus`) |

## Architecture

On Windows, the browser talks to route handlers. Those handlers resolve Desktop, Downloads, Documents, Pictures, Videos, and Music, then refuse anything outside them. Sort, delete, and restore all go through the same path check. On the hosted site those handlers stay closed, and the browser reads only a folder the visitor chooses.

```
Browser
  |
  v
Next.js routes  -->  folder guard  -->  scan / sort / recycle
                         |
                         v
                    Windows folders only
```

## Getting Started

### Prerequisites

- Windows
- Node.js 20 or newer
- No API key

### Installation

```bash
git clone https://github.com/israahamed765/file-organizer.git
cd file-organizer
npm install
npm run dev
```

Open http://localhost:3010.

`npm run build` then `npm start` also serves the app. File actions still need that process to be running on your Windows PC.

## Usage

1. Leave Documents, Pictures, Videos, and Music off until you want them included. Desktop and Downloads start on.
2. Press **Scan**. Review the sort preview and the delete suggestions.
3. Press **Sort now** or **Move selected to the recycle bin** only after the confirm line appears.
4. Restore from the recycle bin at any time. Permanent delete appears after 7 days.
5. Open **Storage** in the header for disk space and the largest folders that were measured.

## Project Structure

```
file-organizer/
├── src/app/                 # Pages and route handlers
├── src/components/organizer # Scan, sort, chat, and storage screens
├── src/lib/files            # Scan, recycle, chat, and storage rules
├── src/lib/system           # Allowed folders and the sort plan
├── docs/images              # README screenshot
├── .env.example             # States that no API key is used
└── README.md
```

## Results and Performance

Measured once on the development PC (Windows, 12 December 2026). These are not a lab benchmark.

| Metric | Value |
| --- | --- |
| Desktop + Downloads scan | 652 files, about 70 seconds, depth of 2 folders |
| Storage sample before it stopped | 4,000 files, then the cap stopped the walk |
| Disk space read from Windows | 206.07 GB used of 237.36 GB |
| SHA-256 duplicate check | At most 40 files, and only files of 80 MB or less that share a size |
| Recycle hold before permanent delete | 7 days |
| Windows Security at that time | Real-time protection on, last quick scan 28 days earlier |

The storage walk says "at least" when it stops early. It does not claim those sizes are the whole disk.

## Design Decisions

- **Why a confirm step instead of auto-clean:** A wrong delete is worse than a slow one. Sort and delete both wait for an explicit yes, and delete lands in the app bin first.
- **Why personal folders only:** Scanning Windows, Program Files, or AppData can break the system or look like malware. Those trees stay out.
- **Why the chat is not a language model:** A model can sound sure and still be guessing. Replies are built from the scan and from Windows Security status, and the chat cannot delete files.
- **Trade-off:** A website cannot open Desktop or Downloads by itself. The hosted page asks the visitor to choose a folder, then reads only that folder. Chrome blocks editing Desktop, Downloads, and Documents because they contain system files, so those moves stay on the Windows app.

## Challenges and Lessons Learned

- **Challenge:** Known-folder paths with Arabic names came back garbled from PowerShell.
  **Solution:** The folder lookup returns UTF-8 as Base64 before Node reads it.
- **Challenge:** Hashing every file, and measuring every `node_modules` tree, made a scan too slow to use.
  **Solution:** SHA-256 runs only for same-size files under 80 MB, with a cap of 40 hashes. Dev folders are measured from the outside with a file cap, and the screen says when the number is a minimum.
- **Challenge:** The same product was asked to run on Vercel, which cannot see the visitor's PC.
  **Solution:** The hosted page asks for one folder in the normal file window and scans it in the browser. Chrome still refuses to edit Desktop, Downloads, and Documents, so the page shows the scan instead of that block. The server still refuses to walk its own disk.

## Roadmap

- [x] Scan, sort preview, and confirmed moves
- [x] Suggestions, recycle bin, and a 7-day wait before permanent delete
- [x] Chat grounded in the scan, plus a Windows Security status read
- [x] Storage page with real disk numbers
- [ ] Keep the last scan on disk so Storage does not measure the folders again on every visit

## License

Distributed under the MIT License. See [LICENSE](LICENSE).

## Author

- GitHub: [israahamed765](https://github.com/israahamed765)
