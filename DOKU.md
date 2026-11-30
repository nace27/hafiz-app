# DOKU – Hafiz-App

## Wofür

Auswendiglernen des Korans: Die App plant jeden Tag Festigen (Manzil), Wiederholen (Sabqi) und Neu lernen (Sabaq), hört beim Vortragen zu, markiert Fehler im Wortlaut und spielt das richtige Wort von Mishary Alafasy vor. Erste Nutzerin: Nils' Schwiegermutter (Android, Arabisch). Später Nils (iPhone, Deutsch).

## Aufbau

```
src/
  App.svelte               Start: Einstellungen laden, erster Start oder Reiter
  screens/
    Onboarding.svelte      erster Start: Sprache, Vorwissen, Lernzeit, Startpunkt, Modell, Startbildschirm-Tipp
    Today.svelte           Reiter „Heute“: Lernpfad mit Stationen, Tagesring, Woche
    Learn.svelte           Vollbild für eine Station: anhören, vortragen, Ergebnis
    Mushaf.svelte          Reiter „Mushaf“: Seitenraster, Kennzahlen, schwache Stellen
    Profile.svelte         Reiter „Profil“: Sprache, Design, Lernzeit, Startpunkt, Modell, Sicherung, Quellen
  components/              TabBar, Station, DayRing, WeekBar, MushafGrid, AyahText
  lib/
    date.ts                lokales Datum
    i18n/                  Texte Arabisch/Deutsch, setLang setzt <html lang/dir>
    theme.ts               Automatisch/Hell/Dunkel → <html data-theme>
    quran/                 Typen, Laden der Seiten-Dateien, Audio-URLs
    compare/compare.ts     Wortvergleich (normalisieren, ausrichten, ok/missing/wrong)
    asr/                   Modellwahl, Erkennung (transformers.js), Audio → 16 kHz, Aufnahme
    store/                 IndexedDB (idb): Einstellungen, Seitenstand, Portion, Fehler, Lerntage
    plan/                  Planer: Portion, Seitenstand, Tagesplan, Serie, Vorwissen, schwache Stellen
    session/               Schritte je Station, StationRunner, Aufbau der Stationen
    backup.ts              Sicherung als JSON-Datei speichern/laden
public/data/               Korantext: meta.json + pages/001–604.json
pwa.config.ts              Manifest und Offline-Regeln
```

## Daten

- **Korantext:** `scripts/build-quran-data.mjs` holt einmalig alle 604 Seiten von `api.quran.com` (Madani-Mushaf). Pro Wort: Uthmani-Text, imlaei-Text, Zeile. Eine Aya gehört zu der Seite, auf der sie beginnt. `meta.json` enthält Suren, Juz-Anfänge (Seite und Aya) und die Seite jeder Aya. Geprüft: 6236 Ayat, keine ohne Seite.
- **Audio:** Aya von EveryAyah (`Alafasy_128kbps`), Wort von QuranCDN (`wbw`). Wird per `fetch` (CORS) geladen, als Blob abgespielt und vom Service Worker zwischengespeichert.
- **Offline:** App, `meta.json` und alle 604 Seiten sind vorab gespeichert (≈ 7 MB). Nach dem ersten Start fragt die App den Browser nach dauerhaftem Speicher.
- **Quellen/Rechte:** Text unverändert von Quran.com; Audio EveryAyah/QuranCDN; Modelle Tarteel (Apache-2.0), ONNX-Umwandlungen von Dritten. Nur private Nutzung in der Familie. Vor einer Veröffentlichung für andere die Lizenzen prüfen und die Modelle selbst aus den offiziellen Tarteel-Gewichten umwandeln.

## Spracherkennung

- Modell: `src/lib/asr/model-config.ts`. Standard `base` (Tarteel whisper-base-ar-quran, q4, ca. 140 MB), Alternative `tiny` (ca. 63 MB, empfindlicher bei Geräuschen). Messwerte: `spike/ERGEBNIS.md`.
- Gerät: WebGPU, wenn vorhanden (etwa zehnmal schneller), sonst WASM. Ausnahme WebKit, siehe unten.
- **iPhone/Safari (WebKit):** immer WASM mit der einfachen Laufzeit und ohne Graph-Optimierung (`src/lib/asr/webkit-runtime.ts`). Grund: Am 30.11.2026 stürzte die Seite auf Nils' iPhone nach dem Modell-Download wiederholt ab. Gemessener Speicher des WebKit-Prozesses mit dem Modell `base`: WebGPU 2,6 GB (Mac-WebKit), WASM mit bisheriger Laufzeit 1,6 GB, jetzt Spitze ca. 0,9–1,05 GB, beim ersten Test danach rund 0,6 GB (iPhone-Simulator, iOS 27.2). Preis: etwa 30 % langsamer. Das Modell `tiny` spart hier kaum etwas (0,9 GB Spitze).
- **Absturzschutz:** Während des Ladens steht `hafiz-asr-loading` in `localStorage`. Findet der nächste Start ihn noch, wird nicht automatisch geladen (sonst Absturzschleife); „Jetzt laden“ versucht es neu.
- Das Modell speichert transformers.js selbst im Browser-Cache; die WASM-Laufzeit cacht der Service Worker.
- Dem Modell nie `language`/`task` übergeben, es lehnt das ab.

## Lernplan (Regeln)

Alle Zahlen in `src/lib/plan/params.ts`.

- Tageszeit (Standard 30 Min.) zu je einem Drittel: Festigen → Wiederholen → Neu lernen. Seiten je Station = Minuten ÷ 2,5.
- **Neu lernen:** Portion 5–7 Mushaf-Zeilen bis zur Aya-Grenze (eine sehr lange Aya allein ist erlaubt), nur innerhalb eines Juz, gelernte Stellen werden übersprungen. Ablauf je Aya: anhören (3×), mit Text, ohne Text; dann verketten 1–2, 1–3 …; der letzte Vortrag ist der Abschluss. Nur wenn er fehlerfrei ist, gilt die Portion als gelernt; sonst bleibt sie am nächsten Tag dran.
- **Reihenfolge:** ab dem Startpunkt im Juz weiter, am Juz-Ende ins vorherige Juz (29 → 28 → …).
- **Wiederholen (Sabqi):** neu gelernte Seiten mit wachsendem Abstand nach Alter (bis 7 Tage täglich, bis 14 Tage alle 2, danach alle 3 Tage); überfällige zuerst, sonst die neuesten. Ab 30 Tagen kommen sie im Festigen dran und wechseln dort.
- **Festigen (Manzil):** fällige Seiten, wackelnde zuerst; Abstände 3, 7, 14, 30 Tage, bei Fehler zurück auf 3. Kein Rückstau nach verpassten Tagen.
- **Angebrochene Seiten:** Ist nur ein Teil einer Seite gelernt, merkt sich die App den Aya-Bereich (`range`) und fragt nur diesen ab.
- **Farben im Mushaf:** Gold = sitzt, Türkis = in Arbeit, Rot = wackelt (≥ 2 Fehler in den letzten 3 Wiederholungen).
- **Serie:** ein Tag zählt, sobald eine Station erledigt ist.
- **„Das war richtig“** nimmt die eben gespeicherten Fehler zurück.
- **„Weiter ohne Prüfung“** (ohne Mikrofon oder Erkennung): zählt weder als bestanden noch als Fehler; Neu lernen gilt dann nicht als gelernt, Seiten behalten ihren Plan.
- **Stille:** Aufnahmen unter 0,6 s oder sehr leise werden nicht geprüft („Nichts gehört“).
- Vortragen ist erst möglich, wenn die Spracherkennung geladen ist; der Download startet nur über den Knopf „Jetzt laden“.
- **Schwache Stellen** (Mushaf-Reiter): Fehler der letzten 14 Tage, nahe Ayat zusammengefasst; Üben dort zählt nicht als Station.
- Eine abgebrochene Station beginnt beim nächsten Öffnen von vorn; erledigte Stationen bleiben erledigt.

## Sicherung

Profil → „Sicherung speichern“ erzeugt `hafiz-sicherung-JJJJ-MM-TT.json` (auf dem Handy über das Teilen-Menü, sonst Download). „Sicherung laden“ prüft Datei und Version, zeigt eine Zusammenfassung und ersetzt den Stand erst nach Bestätigung (in einer Transaktion).

## Testen

- `npm test` deckt Logik und Bildschirme ab (ohne Mikrofon).
- Im Browser mit `?dev=1`: auf dem Lern-Bildschirm erscheint „Testaufnahme“; Testdateien aus `spike/data/wav/` (z. B. `112_4_ausgelassen.wav`).
- Testseite für die Erkennung allein: `https://nace27.github.io/hafiz-test/` (Repo `nace27/hafiz-test` = Ordner `spike/`).

## Offene Punkte

- Kleinere Punkte aus der Abschluss-Prüfung (nicht dringend):
  - Üben an einer schwachen Stelle verschiebt den Plan der ganzen Seite; Stellen über eine Seitengrenze verlieren die Ayat der zweiten Seite.
  - Eine Portion kann über ein Surenende gehen (Anzeige dann z. B. „Al-Mulk 28–3“).
  - Wird der Lern-Bildschirm während einer Aufnahme geschlossen, bleibt das Mikrofon an.
  - „Das war richtig“ nimmt bei Wiederholungen auch frühere, nicht bestätigte Fehler derselben Seite zurück.
  - Abschluss einer Neu-lernen-Station sind vier einzelne Speichervorgänge (nicht in einem Schritt).
  - Eine Station über Mitternacht zählt für den neuen Tag.
  - Dieselbe Sicherungsdatei zweimal hintereinander auswählen tut nichts.
  - Ist alles gelernt, wird der Tag nie „geschafft“ (Neu lernen bleibt offen).
  - Ein Tippen auf „Anhören“ spielt einmal, obwohl der Schritt 3× nennt.
  - Ein Update, während die App offen ist, kann die erste Prüfung danach stören (neu öffnen hilft).
- Sicherheitswarnungen von GitHub: `sharp` (nur Node, steckt nicht in der Browser-App) über `@huggingface/transformers` 3.x und `glob`/`minimatch` (nur Bauwerkzeuge). Behebung erst mit transformers 4 (größerer Versionssprung).
- Audio offline im Flugmodus auf beiden Handys testen.
- Spracherkennung auf dem echten iPhone bestätigen (bisher nur im Simulator geprüft). Auf WebKit rechnet sie im Hauptfaden: Die Oberfläche steht während der Prüfung einige Sekunden still.

- Handy-Test der Schwiegermutter mit eigener Stimme steht aus → entscheidet Modell (base/tiny) und ggf. mehr Toleranz im Vergleich.
- Arabische Oberflächentexte von ihr gegenlesen lassen.
