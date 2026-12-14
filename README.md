# Minecraft

Ein eigenständiges, kleines 3D-Block-Sandbox-Spiel mit prozeduraler Welt.

## Funktionen im aktuellen Prototyp
- 3D-Welt mit Gras, Erde, Stein, Holz, Blättern und Sand
- Blöcke abbauen und platzieren
- Hotbar und Inventar mit sammelbaren Block-Drops
- Lebens- und Hungeranzeige (Prototyp-HUD)
- einfache Tiere mit Gesichtern
- WASD-Bewegung, Springen und Maussteuerung
- experimenteller Mehrspieler-Server über WebSocket

## Starten (Windows / Entwicklung)
```bash
npm install
npm run server
npm run dev
```
Öffne danach http://localhost:5173.

## Windows-EXE bauen
```bash
npm install
npm run dist
```
Die portable EXE und der Installer werden im Ordner `release/` erzeugt.

GitHub Actions baut bei jedem Push auf `main` automatisch Windows-Dateien als Workflow-Artefakt. Für eine GitHub-Release-Version ein Tag wie `v0.1.0` erstellen.

## Hinweis
Dies ist ein früher, eigenständiger Prototyp und kein vollständiger Ersatz für Minecraft. Der Mehrspieler-Modus ist derzeit ein technischer Grundaufbau; Weltänderungen, dauerhafte Welten, Anmeldung und öffentlicher Serverbetrieb sind noch nicht implementiert.
