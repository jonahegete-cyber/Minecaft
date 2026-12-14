const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("minecraftLauncher", {
  getAuthStatus: () => ipcRenderer.invoke("auth:status"),
  login: () => ipcRenderer.invoke("auth:login"),
  logout: () => ipcRenderer.invoke("auth:logout"),
  launch: (settings) => ipcRenderer.invoke("launcher:launch", settings),
  onStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("launcher:status", listener);
    return () => ipcRenderer.removeListener("launcher:status", listener);
  }
});
