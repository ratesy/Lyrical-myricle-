// Electron main process — wraps the published web app in a desktop window.
// Run locally: `npm run electron` (after `npm install --save-dev electron @electron/packager`).
const { app, BrowserWindow, shell } = require("electron");
const path = require("path");

const APP_URL = process.env.LM_APP_URL || "https://lyrical-miracle-studios.lovable.app";

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#0a0414",
    title: "Lyrical Miricals",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadURL(APP_URL);

  // Open external links in the user's default browser instead of new Electron windows.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(APP_URL)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});