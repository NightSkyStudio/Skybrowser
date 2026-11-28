# Electron-Aktualisierungen für SkyBrowser

## Verhalten der Automatisierung

GitHub Actions prüft einmal täglich die neueste stabile Electron-Version. Wenn sie neuer ist als die exakt im Lockfile festgehaltene Version, aktualisiert der Workflow Electron, erhöht die SkyBrowser-Patchversion, führt den vollständigen npm-Sicherheitsaudit und JavaScript-Syntaxprüfungen aus und baut auf einem Windows-Runner den NSIS-x64-Installer. Nur wenn die Prüfungen und der Build erfolgreich sind, werden die Versionsänderung auf `main` gespeichert und ein öffentliches GitHub-Release mit Installer, `latest.yml`, Blockmap und SHA-256-Manifest veröffentlicht. Die installierte App kann dieses vollständige Release anschließend mit `electron-updater` beziehen.

Der Workflow aktualisiert keine Electron-Dateien innerhalb einer laufenden Installation. Electron, Chromium und Node.js bleiben Bestandteil der Browser-Ausgabe; ein neues Electron erfordert einen neuen SkyBrowser-Build. Ein erfolgreicher Build und npm-Audit sind keine vollständige manuelle Funktionsprüfung. Bei inkompatiblen Änderungen kann der Build abbrechen oder Laufzeitprobleme können trotz bestandener automatischer Prüfungen auftreten.

## Stand bei Einrichtung

Am 28. November 2026 listete die offizielle Electron-Releaseseite Electron **45.5.0** als neueste stabile Version mit Chromium **156.0.8078.109** und Node.js **24.22.3**. SkyBrowser 1.4.0 verwendet Electron 45.5.0; beim Einrichten war daher keine sofortige Electron-Aktualisierung nötig.

Electron unterstützt laut eigener Richtlinie jeweils die drei neuesten stabilen Hauptversionen. Neue stabile Hauptversionen erscheinen üblicherweise im Acht-Wochen-Rhythmus. Der tägliche Check ist nötig, damit auch zwischen Hauptversionen veröffentlichte stabile Sicherheitskorrekturen zeitnah erkannt werden.

Der Workflow begrenzt GitHub-Token-Rechte auf Repository-Inhalte und verwendet ausschließlich die offiziellen GitHub-Actions zum Checkout und Einrichten von Node.js. Die Windows-2025-Runner stellen Node.js, npm und GitHub CLI bereit. Die Aktionsversionen werden im Workflow an feste Commit-SHAs gebunden.

GitHub führt geplante Workflows auf dem Standard-Branch aus; unter hoher Auslastung können Zeitpläne verspätet ausgeführt oder übersprungen werden. In öffentlichen Repositories können geplante Workflows zudem nach 60 Tagen ohne Repository-Aktivität deaktiviert werden. Ein fehlgeschlagener Sicherheitscheck oder Installer-Build veröffentlicht kein Release; der Fehler muss dann behoben werden, bevor neue Updates verteilt werden.

## Offizielle Quellen

- Electron-Releaseliste mit stabiler Electron-, Chromium- und Node.js-Version: <https://releases.electronjs.org/>
- Electron-Unterstützungsrichtlinie und Release-Takt: <https://electronjs.org/docs/latest/tutorial/electron-timelines>
- GitHub-Actions-Workflowsyntax, Cron-Zeitpläne und Token-Berechtigungen: <https://docs.github.com/actions/using-workflows/workflow-syntax-for-github-actions>
- GitHub-Actions-Planungsereignisse und Einschränkungen: <https://docs.github.com/actions/using-workflows/events-that-trigger-workflows#schedule>
- Windows-2025-Runner-Softwareliste, einschließlich GitHub CLI: <https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-Readme.md>
- Offizielle Checkout-Aktion, Release `v7.0.1`, Commit `3d3c42e5aac5ba805825da76410c181273ba90b1`: <https://github.com/actions/checkout/releases/tag/v7.0.1>
- Offizielle Setup-Node-Aktion, Release `v7.1.0`, Commit `949feb2413d6458794dcd2491c4babbbce0c15c1`: <https://github.com/actions/setup-node/releases/tag/v7.1.0>
