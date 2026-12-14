const api = window.minecraftLauncher;
const loginButton = document.querySelector("#loginButton");
const playButton = document.querySelector("#playButton");
const accountLabel = document.querySelector("#accountLabel");
const statusTitle = document.querySelector("#statusTitle");
const statusMessage = document.querySelector("#statusMessage");
const statusIndicator = document.querySelector("#statusIndicator");
const progressBar = document.querySelector("#progressBar");
const statusPercent = document.querySelector("#statusPercent");
const versionSelect = document.querySelector("#versionSelect");

function setStatus(message, kind = "info", percent = null) {
  statusMessage.textContent = message;
  statusTitle.textContent = kind === "error" ? "Fehler" : kind === "success" ? "Erfolgreich" : kind === "progress" ? "Minecraft wird vorbereitet" : "Bereit";
  statusMessage.classList.toggle("error", kind === "error");
  document.querySelector(".status-card").classList.toggle("busy", kind === "progress");
  statusIndicator.style.background = kind === "error" ? "#e56d6d" : kind === "success" ? "#62c878" : kind === "progress" ? "#e8b84c" : "#62c878";
  if (percent !== null) {
    progressBar.style.width = Math.max(0, Math.min(100, percent)) + "%";
    statusPercent.textContent = Math.round(percent) + "%";
  } else if (kind !== "progress") {
    statusPercent.textContent = "";
    if (kind !== "success") progressBar.style.width = "0%";
  }
}

function setSignedIn(signedIn) {
  accountLabel.textContent = signedIn ? "Microsoft-Konto verbunden" : "Nicht angemeldet";
  loginButton.textContent = signedIn ? "Abmelden" : "Mit Microsoft anmelden";
  playButton.disabled = !signedIn;
  playButton.style.opacity = signedIn ? "1" : ".5";
}

loginButton.addEventListener("click", async () => {
  loginButton.disabled = true;
  if (loginButton.textContent === "Abmelden") {
    await api.logout();
    setSignedIn(false);
    setStatus("Du bist abgemeldet.");
  } else {
    setStatus("Microsoft-Anmeldung wird geöffnet …", "progress");
    const result = await api.login();
    if (result.success) {
      setSignedIn(true);
      setStatus("Angemeldet. Du kannst Minecraft jetzt starten.", "success");
    } else {
      setStatus(result.error || "Anmeldung fehlgeschlagen.", "error");
    }
  }
  loginButton.disabled = false;
});

playButton.addEventListener("click", async () => {
  playButton.disabled = true;
  loginButton.disabled = true;
  setStatus("Prüfe Konto und bereite Minecraft vor …", "progress", 0);
  const result = await api.launch({ version: versionSelect.value });
  if (!result.success) {
    setStatus(result.error || "Minecraft konnte nicht gestartet werden.", "error");
    playButton.disabled = false;
  } else {
    setStatus("Minecraft wurde gestartet. Dieses Fenster bleibt dein Launcher.", "success", 100);
    playButton.disabled = false;
  }
  loginButton.disabled = false;
});

api.onStatus(({ message, kind }) => {
  if (kind === "progress") {
    try {
      const payload = JSON.parse(message);
      const event = payload.event;
      if (event === "launch_download") {
        const p = payload.data.percent || 0;
        setStatus("Lade Minecraft-Dateien herunter …", "progress", p);
      } else if (event === "launch_check_java") {
        setStatus("Prüfe und installiere die passende Java-Runtime …", "progress");
      } else if (event === "launch_launch") {
        setStatus("Starte die echte Minecraft Java Edition …", "progress", 100);
      } else if (event === "launch_close") {
        setStatus("Minecraft wurde geschlossen (Exit-Code " + payload.data + ").", "success", 100);
      } else if (event === "launch_crash") {
        setStatus("Minecraft ist abgestürzt. Prüfe die Spiel-Logs.", "error");
      } else if (event === "download_error") {
        setStatus("Downloadfehler: " + (payload.data.message || payload.data.filename), "error");
      }
    } catch {
      setStatus(message, "progress");
    }
  } else {
    setStatus(message, kind);
  }
});

api.getAuthStatus().then(({ signedIn }) => {
  setSignedIn(signedIn);
  setStatus(signedIn ? "Dein Konto ist gespeichert. Du kannst Minecraft starten." : "Melde dich an, um Minecraft Java Edition zu starten.", "info");
});
