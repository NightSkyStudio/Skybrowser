# SkyBrowser

SkyBrowser ist ein schlanker Desktop-Browser für Windows 10/11 (64 Bit), mit deutscher Oberfläche, Tabs, Werbe- und Trackerblocker, Privatmodus und lokaler Datenhaltung. Er basiert auf Electron und wird als NSIS-x64-Installer verteilt.

## Download und Installation

Die aktuelle Windows-Ausgabe findest du auf der [GitHub-Releases-Seite](https://github.com/NightSkyStudio/Skybrowser/releases/latest). Lade dort den Installer `SkyBrowser-Setup-<Version>.exe` herunter, doppelklicke ihn und folge den Installationsschritten. Die Installation ist pro Benutzer vorgesehen und benötigt normalerweise keine Administratorfreigabe.

Der Installer ist nicht code-signiert. Windows kann deshalb eine SmartScreen-Warnung anzeigen. Zu jedem Release gehört eine `SHA256SUMS.txt`, mit der sich der Installer prüfen lässt.

## Automatische Updates

Eine installierte SkyBrowser-Version sucht etwa 12 Sekunden nach dem Start und danach alle 12 Stunden nach einem Update. Ist eines verfügbar, wird es im Hintergrund heruntergeladen und beim Beenden oder nächsten Neustart installiert. Die Prüfung läuft nur, während SkyBrowser geöffnet ist.

Neue Builds verwenden `NightSkyStudio/Skybrowser` als Update-Ziel. Bereits installierte ältere Versionen erreichen ihre Updates über GitHubs Weiterleitung von der bisherigen Repository-Adresse.

GitHub Actions kontrolliert täglich die neueste stabile Electron-Version. Sobald eine neuere stabile Version verfügbar ist, aktualisiert der Workflow die Electron-Abhängigkeit, erhöht die SkyBrowser-Patchversion, führt den vollständigen npm-Sicherheitsaudit und JavaScript-Syntaxprüfungen aus und baut den Windows-Installer. Nur bei erfolgreichen Prüfungen wird der Versionsstand auf `main` gespeichert und ein öffentliches Release mit Installer, `latest.yml`, Blockmap und SHA-256-Manifest veröffentlicht. Der installierte Browser kann dieses vollständige Release anschließend automatisch beziehen.

Electron und Chromium werden nicht innerhalb einer laufenden Installation einzeln ersetzt. Sie sind Teil des vollständigen SkyBrowser-Pakets; eine neuere Electron-Version erfordert daher einen neuen SkyBrowser-Build. Schlägt eine Prüfung oder der Build fehl, wird kein Release veröffentlicht.

## Funktionen

- Tabs öffnen, schließen, anheften, duplizieren und per Drag & Drop umsortieren. Über die Layout-Schaltfläche in der Symbolleiste lassen sich 2 Tabs nebeneinander oder übereinander sowie 4 Tabs (2 × 2) und 6 Tabs (3 × 2) in einem Fenster anordnen. Benötigt werden entsprechend viele geöffnete Webseiten-Tabs; angeordnet wird in Tab-Leisten-Reihenfolge, beginnend mit dem aktiven Tab.
- Sitzungen mit aktiven und angehefteten Tabs, Snap-Layout sowie Fenstergröße und -position lokal speichern und wiederherstellen. Das Ziehen eines Tabs auf einen anderen behält weiterhin die schnelle Zwei-Spalten-Ansicht bei.
- RAM sparen: Nicht angeheftete Tabs außerhalb der aktiven Ansicht werden standardmäßig nach 15 Minuten im Hintergrund entladen; aktive, in Snap-Kacheln angezeigte, gerade ladende und hörbare Tabs bleiben geöffnet. In den Einstellungen sind 5, 15 oder 30 Minuten sowie „Aus“ wählbar. Beim Anklicken lädt ein entladener Tab neu. Ungespeicherte Eingaben und flüchtiger Seitenzustand können dabei verloren gehen.
- Homelab-Startseite mit privaten Links zu Unraid, Docker-Weboberflächen und VMs; die Ansicht kann normal oder hochkant und links oder rechts dargestellt werden.
- Startseite mit Uhr, Begrüßung, Suche, Schnellwahl-Kacheln und veränderbarem Hintergrund; standardmäßig ein CSS-Sternenhimmel, zusätzlich Nordlicht und schlicht dunkel.
- Datenschutzfunktionen mit Filtern für bekannte Werbe-, Analyse- und Tracking-Domains, Schutz vor Drittanbieter-Cookies sowie Rückfragen zu sensiblen Website-Berechtigungen.
- Medien benötigen eine Nutzeraktion, bevor sie starten dürfen; das ist keine Garantie gegen jede Webseitenlogik.
- Die Einstellungen sind in SkyBrowser-Bereiche für Start & Suche, Darstellung, Datenschutz, Downloads, Bedienungshilfe, Systemdaten, Erweiterungen und Browser-Info gegliedert. Rechtschreibsprache und Seitenzoom lassen sich dort ebenfalls einstellen.
- Erweiterungen können aus entpackten lokalen Chrome-Erweiterungsordnern geladen, deaktiviert, aktiviert und entfernt werden. Sie werden im normalen Browserprofil gespeichert und beim Start erneut geladen. Vor dem Laden zeigt SkyBrowser die deklarierten Berechtigungen an.
- Lesezeichen, Verlauf, Downloads, Privatmodus, Seitensuche, Zoom, Drucken, Seite speichern und Tastenkürzel.

**Hinweis zum Homelab:** Die Homelab-Ansicht ist eine private Link-Startseite, keine Unraid-API und keine Fernverwaltung. Sie öffnet eingetragene Webseiten und verändert keine Docker- oder VM-Einstellungen. Verwende für Fernzugriff bevorzugt VPN und HTTPS und speichere dort keine Passwörter oder API-Schlüssel.

## Profil und lokale Daten

Einstellungen, Lesezeichen, Verlauf und Sitzung werden lokal in `%APPDATA%\NickBrowser\nickbrowser-data.json` gespeichert. Der historische Ordner- und Dateiname bleibt zur Upgrade-Kompatibilität erhalten. Downloads landen standardmäßig im Windows-Download-Ordner. Es gibt keine Cloud-Synchronisierung.

## Sicherheit und Einschränkungen

- Installer und Updates sind mangels Windows-Code-Signaturzertifikat unsigniert; SmartScreen kann warnen und Windows erhält keine gleichwertige Herausgeberprüfung wie bei konsistent signierten Paketen.
- Der CI-Build prüft Abhängigkeiten, JavaScript-Syntax und die Erzeugung des Installers. Das ist keine vollständige manuelle Funktionsprüfung; inkompatible Änderungen können trotz erfolgreichem Build Laufzeitprobleme verursachen.
- Chromium aktualisiert sich nicht unabhängig. Sicherheitskorrekturen kommen mit einer neuen Electron-Version und einem neuen SkyBrowser-Release.
- Electron unterstützt nur einen Teil der Chrome-Erweiterungs-APIs. Der Chrome Web Store und gepackte `.crx`-Dateien werden nicht unterstützt; einzelne Erweiterungen können deshalb ausfallen. Erweiterungen sind zusätzlicher ausführbarer Code und können abhängig von ihren Berechtigungen Webseiten lesen oder verändern. Installiere nur Erweiterungen aus Quellen, denen du vertraust.
- SkyBrowser enthält derzeit keinen eigenen Passwortmanager, Chrome-Synchronisierung, Chrome-Datenimport oder generative KI-Funktionen. Eine Erweiterung kann manche Zusatzfunktionen bereitstellen, sofern sie mit Electron kompatibel ist; das wird nicht garantiert.
- Die App und der Quellcode in diesem Repository sind unter MIT lizenziert. Abhängigkeiten unterliegen ihren jeweiligen Lizenzen.

## Quellcode und Entwicklung

Der Quellcode liegt in diesem öffentlichen Repository. Für lokale Entwicklung benötigst du Node.js 22 und npm. Installiere die Abhängigkeiten mit `npm ci`; `npm start` startet die Anwendung. Unter Windows erstellt `npm run dist:installer` einen NSIS-x64-Installer, ohne etwas auf GitHub hochzuladen.

Details zum Updateprozess und seine offiziellen Quellen stehen in [`docs/electron-auto-update.md`](docs/electron-auto-update.md).
