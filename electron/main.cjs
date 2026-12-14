const { app, BrowserWindow, ipcMain, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

let mainWindow;
let account = null;
let launcher = null;
let launchInProgress = false;

const accountFile = () => path.join(app.getPath("userData"), "account.dat");

function saveAccount(value) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Windows kann die Kontodaten derzeit nicht sicher verschlüsseln.");
  }
  fs.mkdirSync(app.getPath("userData"), { recursive: true });
  fs.writeFileSync(accountFile(), safeStorage.encryptString(JSON.stringify(value)));
}

function loadAccount() {
  try {
    if (!safeStorage.isEncryptionAvailable() || !fs.existsSync(accountFile())) return null;
    const encrypted = fs.readFileSync(accountFile());
    return JSON.parse(safeStorage.decryptString(encrypted));
  } catch {
    return null;
  }
}

function sendStatus(message, kind = "info") {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("launcher:status", { message, kind });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 850,
    minHeight: 600,
    backgroundColor: "#111318",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
}

async function getLibrary() {
  return import("eml-lib");
}

ipcMain.handle("auth:status", () => ({ signedIn: Boolean(account) }));

ipcMain.handle("auth:login", async () => {
  try {
    const { MicrosoftAuth } = await getLibrary();
    const auth = new MicrosoftAuth(mainWindow);
    account = await auth.auth();
    saveAccount(account);
    sendStatus("Microsoft-Konto erfolgreich verbunden.", "success");
    return { success: true };
  } catch (error) {
    sendStatus(error.message || "Anmeldung fehlgeschlagen.", "error");
    return { success: false, error: error.message || "Anmeldung fehlgeschlagen." };
  }
});

ipcMain.handle("auth:logout", () => {
  account = null;
  try { if (fs.existsSync(accountFile())) fs.unlinkSync(accountFile()); } catch {}
  sendStatus("Du bist abgemeldet.", "info");
  return { success: true };
});

ipcMain.handle("launcher:launch", async (_event, settings = {}) => {
  if (launchInProgress) return { success: false, error: "Minecraft wird bereits gestartet." };
  if (!account) return { success: false, error: "Melde dich zuerst mit deinem Microsoft-Konto an." };

  launchInProgress = true;
  try {
    const { Launcher, MicrosoftAuth } = await getLibrary();
    const auth = new MicrosoftAuth(mainWindow);
    if (!(await auth.validate(account))) {
      account = await auth.refresh(account);
      saveAccount(account);
    }

    launcher = new Launcher({
      root: "minecraft",
      account,
      minecraft: {
        version: settings.version || "latest_release",
        loader: { loader: "vanilla" }
      },
      java: { install: "auto" },
      memory: { min: 1024, max: 4096 },
      window: { width: 1280, height: 720, fullscreen: false },
      storage: "shared",
      cleaning: { enabled: false }
    });

    const events = [
      "launch_compute_download", "launch_download", "launch_install_loader",
      "launch_copy_assets", "launch_extract_natives", "launch_patch_loader",
      "launch_check_java", "launch_clean", "launch_launch", "launch_crash",
      "launch_close", "download_progress", "download_error", "download_end",
      "extract_progress", "extract_end", "java_info"
    ];
    for (const eventName of events) {
      launcher.on(eventName, (data) => {
        let detail = data;
        if (eventName === "launch_download" && data?.total) {
          const total = data.total.amount || 0;
          detail = { ...data, percent: total ? Math.round((data.downloaded?.amount || 0) / total * 100) : 0 };
        }
        sendStatus(JSON.stringify({ event: eventName, data: detail }), "progress");
      });
    }

    sendStatus("Minecraft wird vorbereitet …", "info");
    await launcher.launch();
    return { success: true };
  } catch (error) {
    sendStatus(error.message || "Minecraft konnte nicht gestartet werden.", "error");
    return { success: false, error: error.message || "Start fehlgeschlagen." };
  } finally {
    launchInProgress = false;
  }
});

app.whenReady().then(() => {
  account = loadAccount();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
