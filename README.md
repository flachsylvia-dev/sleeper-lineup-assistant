# Sleeper Lineup Assistant – PWA V1.0

Eine installierbare Progressive Web App für iPhone. Sprache: Deutsch.

## Enthalten
- Sleeper-Benutzer über öffentlichen Benutzernamen suchen (voreingestellt: Azog87)
- NFL-Ligen der aktuellen Saison laden
- Eigenes Roster, Starter und Bank lesen
- Liga-Aufstellungsplätze berücksichtigen
- Regelbasierter Startaufstellungs-Vorschlag mit verfügbaren Sleeper-Metadaten
- Änderungen anzeigen und als Text-Checkliste exportieren
- PWA-Manifest und Service Worker

## Wichtige Grenzen
Sleeper dokumentiert die API als read-only. Diese App kann keine Aufstellung in Sleeper speichern oder ändern. Der Button „Vorschlag übernehmen“ exportiert deshalb nur eine Checkliste.
Sleeper liefert über die verwendeten Endpunkte keine verlässlichen wöchentlichen Fantasy-Projektionen. Die Optimierung verwendet deshalb nur eine einfache Fallback-Heuristik auf Basis von Injury-Status, Active-Flag und Depth-Chart-Order. Das ist keine echte Expected-Points-Optimierung und sollte vor jeder Entscheidung geprüft werden.
Kein Login, Passwort oder Sleeper-Token wird abgefragt oder gespeichert.

## Hosting
Eine PWA benötigt HTTPS. Lade den Inhalt dieses Ordners auf einen statischen HTTPS-Host (z.B. GitHub Pages, Netlify oder Cloudflare Pages). Danach die URL in Safari auf dem iPhone öffnen.

## Auf dem iPhone installieren
1. PWA-URL in Safari öffnen.
2. Teilen antippen.
3. „Zum Home-Bildschirm“ wählen.
4. „Hinzufügen“ antippen.

## Lokal testen
Mit einem lokalen statischen Server im Projektordner ausliefern. Service Worker funktionieren nur über HTTPS oder localhost.

## Bekannte Einschränkungen
- Große `/players/nfl`-Antwort: wird nur im Arbeitsspeicher der Sitzung gehalten.
- Liga-Saison wird anhand des aktuellen Datums automatisch bestimmt.
- Bei ungewöhnlichen Roster-Slot-Bezeichnungen kann die Zuordnung geprüft werden müssen.
- iOS-Push, Hintergrundüberwachung und Sleeper-Schreibzugriff sind nicht enthalten.
