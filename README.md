# MailMonkey 🐵

MailMonkey is a modern, high-density, and premium cross-platform desktop application designed to visualize, clean up, and backup IMAP mailboxes. It serves as a direct, modern successor to the classic **IMAPSize** utility, built on Electron and powered by a highly optimized backend.

In addition to traditional local email management, MailMonkey features a low-overhead **SSH Remote Execution (Agent Mode)** designed to execute sync, scan, and stripping routines directly on a remote cloud server. This is ideal for users with low-bandwidth internet connections who need to manage massive email volumes without local downloads.

---

## Key Features

*   **Interactive Folder Size Visualizer**: Sweep and analyze folder sizes concurrently. Instantly pinpoint large folders with visual warnings when quota limits or critical size thresholds are crossed.
*   **Selective Attachment Stripping**: Parse and strip attachments out of emails while leaving the message body intact. Appends status tags and updates MIME structures automatically.
*   **Incremental Mailbox Backups**: Sync email folders locally or remotely. Tracks UIDs via a local manifest file to download only new emails.
*   **MIME/Mailbox Format Converters**: Split large `.mbox` files into individual `.eml` files (handling `From ` unescaping), or merge `.eml` folders into unified `.mbox` files.
*   **SSH Remote Execution (Agent Mode)**: Securely connect to a remote shell server. MailMonkey deploys a self-contained, self-healing CLI agent on the server and runs all backup, sweep, and stripping operations directly on the remote server's fast connection.
*   **Premium Dark UI**: Built with Outfit & JetBrains Mono typography, smooth glassmorphic panels, responsive quotas, and micro-animations.

---

## Installation & Setup

### Prerequisites
*   Node.js (v18 or higher recommended)
*   npm (v9 or higher)

### Installation
Clone the repository and install the local dependencies:
```bash
git clone https://github.com/repairgenie/MailMonkey.git
cd MailMonkey
npm install
```

---

## Development & Testing

### Running Locally
To launch the application in development mode:
```bash
npm start
```

### Running Automated Tests
We maintain an E2E Playwright test suite covering launcher boot, profile setup, size sweep visual threshold styling, double-click message rendering, attachment checkbox selectors, conversion utilities, and SSH mock execution:
```bash
npm run test
```

---

## Packaging & Distribution

> [!NOTE]
> Running `npm install` only downloads dependencies and does **not** generate executable binaries or the `dist/` directory. You must explicitly run the package command to compile the target assets.

MailMonkey is configured to compile unpacked and distributable installer packages for Windows, macOS, and Linux from a single Linux host (bypassing native dependency rebuilds using pure JavaScript crypto fallbacks).

Build all platform packages with one command:
```bash
npm run package
```

### Output Directory Structure
After running the package command, the binaries will be generated and organized under the `dist/` directory:
```
dist/
├── win/              # Unpacked Windows Executable (MailMonkey.exe)
├── mac/              # macOS Package Binaries
│   ├── x64/          # Intel Unpacked Application (.app)
│   ├── arm64/        # Apple Silicon Unpacked Application (.app)
│   ├── *.zip         # Compressed Portable packages for Intel & Apple Silicon
└── linux/            # Linux Distributable Formats
    ├── unpacked/     # Unpacked executable directory
    ├── *.deb         # Debian package installer
    └── *.AppImage    # Standalone AppImage package
```

*(Note: Building the `.rpm` package requires `rpmbuild` to be installed on the host system).*

---

## Tech Stack
*   **Frontend**: Vanilla HTML5, CSS3 Variables, JavaScript (ES6+), Outfit & JetBrains Mono Google Fonts.
*   **Runtime**: Electron (v31)
*   **IMAP/Email Parsing**: `imapflow`, `mailparser`, `nodemailer`
*   **SSH Pipeline**: `ssh2`
*   **Testing**: Playwright Test
*   **Packaging**: `electron-builder`
