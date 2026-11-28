# SkyBrowser 1.4.0

SkyBrowser ist ein schlanker Desktop-Browser für Windows 10/11 (64 Bit), mit deutscher Oberfläche, Tabs, Werbe- und Trackerblocker, Privatmodus und lokaler Datenhaltung. Die Windows-Ausgabe basiert auf Electron 45.5.0 mit Chromium 156 und wird als NSIS-Installer verteilt.

## Download und Installation

Die verfügbaren Installer und Update-Dateien stehen auf der [GitHub-Releases-Seite](https://github.com/NickRostie/Skybrowser/releases/latest).

1. Lade dort `SkyBrowser-Setup-1.4.0.exe` herunter.
2. Doppelklicke die EXE und folge den Installationsschritten. Die Installation ist pro Benutzer vorgesehen und benötigt normalerweise keine Administratorfreigabe.
3. Der Installer ist nicht code-signiert. Windows kann deshalb eine SmartScreen-Warnung anzeigen. Prüfe bei Bedarf die SHA-256-Prüfsumme unten.

Wer eine frühere NickBrowser-1.3.0-Testausgabe oder die portable 1.2.0-Ausgabe verwendet, muss 1.4.0 einmal manuell installieren. Sitzung, Lesezeichen und Einstellungen bleiben im bisherigen Profilordner erhalten.

## Automatische Updates

Der Installer enthält `electron-updater` mit GitHub als Update-Provider für [`NickRostie/Skybrowser`](https://github.com/NickRostie/Skybrowser). SkyBrowser prüft nach dem Start und danach etwa alle 12 Stunden auf Updates. Verfügbare Updates werden im Hintergrund heruntergeladen und beim Beenden beziehungsweise nächsten Neustart installiert. Unter **Einstellungen → Über SkyBrowser** kann manuell geprüft oder ein heruntergeladenes Update sofort installiert werden.

Für automatische Updates müssen die Releases die zugehörige `latest.yml`, den Installer und die Blockmap enthalten. Die Blockmap und `latest.yml` werden deshalb neben dem Installer als Release-Assets bereitgestellt. Der Updater kann nicht prüfen, während SkyBrowser geschlossen ist; nach dem nächsten Start wird wieder gesucht.

## Funktionen

- Tabs öffnen, schließen, anheften, duplizieren, per Drag & Drop umsortieren oder auf einen anderen Tab ziehen, um zwei Webseiten nebeneinander zu teilen.
- Sitzungen mit aktiven und angehefteten Tabs, geteilter Ansicht sowie Fenstergröße und -position lokal speichern und wiederherstellen.
- Homelab-Startseite mit privaten Links zu Unraid, Docker-Weboberflächen und VMs; die Ansicht kann normal oder hochkant und links oder rechts dargestellt werden.
- Startseite mit Uhr, Begrüßung, Suche, Schnellwahl-Kacheln und veränderbarem Hintergrund; standardmäßig ein CSS-Sternenhimmel, zusätzlich Nordlicht und schlicht dunkel.
- Datenschutzfunktionen mit Filtern für bekannte Werbe-, Analyse- und Tracking-Domains, Schutz vor Drittanbieter-Cookies sowie Rückfragen zu sensiblen Website-Berechtigungen.
- Medien benötigen eine Nutzeraktion, bevor sie starten dürfen; das ist keine Garantie gegen jede Webseitenlogik.
- Lesezeichen, Verlauf, Downloads, Privatmodus, Seitensuche, Zoom, Drucken, Seite speichern und Tastenkürzel.

**Hinweis zum Homelab:** Die Homelab-Ansicht ist eine private Link-Startseite, keine Unraid-API und keine Fernverwaltung. Sie öffnet eingetragene Webseiten und verändert keine Docker- oder VM-Einstellungen. Verwende für Fernzugriff bevorzugt VPN und HTTPS und speichere dort keine Passwörter oder API-Schlüssel.

## Profil und lokale Daten

Einstellungen, Lesezeichen, Verlauf und Sitzung werden lokal in `%APPDATA%\NickBrowser\nickbrowser-data.json` gespeichert. Der historische Ordner- und Dateiname bleibt zur Upgrade-Kompatibilität erhalten. Downloads landen standardmäßig im Windows-Download-Ordner. Es gibt keine Cloud-Synchronisierung.

## Dateien und Prüfsummen

Für die Installation genügt die `.exe`. Die `.blockmap` und `latest.yml` benötigt der automatische Updater. Die Releases enthalten außerdem `SHA256SUMS.txt` mit Prüfsummen der Dateien.

| Datei | SHA-256 |
| --- | --- |
| `SkyBrowser-Setup-1.4.0.exe` | `b3fe3101089fd89e0f21211e7ecc1fb6d2450ce4ad2593e803a0cce74db3b538` |
| `SkyBrowser-Setup-1.4.0.exe.blockmap` | `e63a7f468e9ce692124a67f4ef2b7e8ba2942f99b8a36c605c14514d86a50e84` |
| `latest.yml` | `d553f0ebc39d96bc6080422bb33cea9aefd821dbb3729d42d21688ef830d40fb` |

## Sicherheit und Einschränkungen

- Installer und Updates sind mangels Windows-Code-Signaturzertifikat unsigniert; SmartScreen kann warnen und Windows erhält keine gleichwertige Herausgeberprüfung wie bei konsistent signierten Paketen.
- Chromium aktualisiert sich nicht unabhängig. Sicherheitskorrekturen erfordern einen neuen SkyBrowser-Build und ein neues Release.
- Der Installer wurde in einer Sandbox für Windows x64 gebaut; ein nativer Starttest auf Windows war in dieser Umgebung nicht möglich.
- Dieses Repository verteilt Installer- und Update-Dateien. Der Browser-Quellcode ist nicht Bestandteil des hier veröffentlichten Commits.
