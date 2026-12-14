const { app, BrowserWindow, dialog } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const PORT = 3210;
const DEV_URL = process.env.ELECTRON_DEV_URL || "http://localhost:3010";

let mainWindow = null;
let serverProcess = null;

function serverUrl() {
  return app.isPackaged ? `http://127.0.0.1:${PORT}` : DEV_URL;
}

function startPackagedServer() {
  const standaloneDir = path.join(process.resourcesPath, "standalone");
  const serverPath = path.join(standaloneDir, "server.js");
  serverProcess = spawn(process.execPath, [serverPath], {
    cwd: standaloneDir,
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      PORT: String(PORT),
      HOSTNAME: "127.0.0.1",
    },
  });
  serverProcess.stdout?.on("data", (chunk) => process.stdout.write(chunk));
  serverProcess.stderr?.on("data", (chunk) => process.stderr.write(chunk));
}

function waitForServer(url) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const attempt = () => {
      const request = http.get(url, (response) => {
        response.resume();
        resolve();
      });
      request.on("error", () => {
        if (Date.now() - started > 30000) reject(new Error("The file organizer did not start."));
        else setTimeout(attempt, 400);
      });
    };
    attempt();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: "منظم الملفات",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.loadURL(serverUrl());
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function stopServer() {
  if (!serverProcess || serverProcess.killed) return;
  if (process.platform === "win32" && serverProcess.pid) {
    spawn("taskkill", ["/pid", String(serverProcess.pid), "/f", "/t"], { windowsHide: true });
  } else {
    serverProcess.kill();
  }
  serverProcess = null;
}

app.whenReady().then(async () => {
  try {
    if (app.isPackaged) startPackagedServer();
    await waitForServer(serverUrl());
    createWindow();
  } catch (error) {
    dialog.showErrorBox("منظم الملفات", error instanceof Error ? error.message : "The app did not start.");
    app.quit();
  }
});

app.on("window-all-closed", () => {
  stopServer();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  stopServer();
});
