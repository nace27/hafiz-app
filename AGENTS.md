# AGENTS.md – Hafiz-App

Web-App (PWA) zum Koran-Auswendiglernen für die Familie. Konzept: `docs/superpowers/specs/2026-11-29-hafiz-app-design.md`, Bauplan: `docs/superpowers/plans/2026-11-29-hafiz-app.md`, Aufbau und Abläufe: `DOKU.md`.

## Befehle

- `npm run dev` – Entwicklungsserver (`http://localhost:5173/hafiz-app/`, mit `?dev=1` Testaufnahmen als Datei, `?lang=de|ar` erzwingt Sprache)
- `npm test` – alle Tests (Vitest, jsdom, fake-indexeddb)
- `npx svelte-check --tsconfig ./tsconfig.app.json` – Typprüfung
- `npm run build` – Produktionsbau nach `dist/`
- `node scripts/build-quran-data.mjs` – Korantext neu holen (nur bei Bedarf, Ergebnis ist eingecheckt)
- `node scripts/make-icons.mjs` – App-Symbole aus `public/icons/icon.svg`

Veröffentlichung: `bash scripts/deploy.sh` testet, baut und schiebt `dist/` in den Zweig `gh-pages` → `https://nace27.github.io/hafiz-app/`. (GitHub Actions wäre möglich, braucht aber `gh auth refresh -s workflow`.)

## Regeln

- Kein Server, keine Konten, keine Profile. Nutzerdaten nur in IndexedDB auf dem Gerät; Aufnahmen werden nie hochgeladen.
- Jeder Text der Oberfläche über `t()` aus `src/lib/i18n/{de,ar}.ts`; beide Dateien haben dieselben Schlüssel (Test prüft das). Arabisch ist Standard und läuft von rechts nach links.
- Korantext nie verändern. Anzeige aus `uth` (Uthmani), Vergleich aus `iml` (imlaei).
- Fehler beim Vortrag nie benennen („ausgelassen“, „vertauscht“), nur Stelle markieren (`ok | missing | wrong`).
- Keine Herzen, Leben, Strafen, Konfetti oder Comicfiguren. Kein Tajwid-Urteil.
- Datum immer lokal (`src/lib/date.ts`), nie UTC.
- Stellschrauben des Lernplans nur in `src/lib/plan/params.ts`.
- Modell tauschen: nur `ACTIVE_MODEL` in `src/lib/asr/model-config.ts`.
- Fachlogik als reine TypeScript-Module mit Tests; Svelte-Bildschirme bleiben dünn. Neue Logik zuerst mit fehlschlagendem Test.
- Commit-Nachrichten auf Deutsch, Zeile `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` am Ende.
