const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const { fork } = require("node:child_process");
let server;
function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 850, minHeight: 560,
    backgroundColor: "#87c9f5",
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, "../dist/index.html"));
}
app.whenReady().then(() => {
  server = fork(path.join(__dirname, "../server/server.cjs"), [], { stdio: "ignore" });
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("before-quit", () => { if (server) server.kill(); });