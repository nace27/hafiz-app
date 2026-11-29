# Hafiz-App – Konzept

Stand: 29.11.2026 · Status: Entwurf zur Freigabe

## Worum es geht

Eine App zum Auswendiglernen des Korans. Man trägt Verse aus dem Gedächtnis vor, die App hört zu, erkennt Fehler im Wortlaut und hilft, sie auszubessern. Sie plant außerdem jeden Tag, was neu gelernt und was wiederholt wird.

**Warum:** Nils' Schwiegermutter hat sich so etwas gewünscht. Sie lernt allein, ohne Lehrerin, und braucht deshalb jemanden, der zuhört und Fehler bemerkt, und einen festen Plan. Später will Nils selbst Arabisch von Grund auf und den Koran lernen. Sein Teil baut auf diesem Fundament auf, gehört aber nicht zu diesem Konzept.

## Nutzerinnen und Nutzer

- **Schwiegermutter (zuerst):** liest den Koran sicher, kann schon etwas auswendig (vermutlich Juz Amma), lernt 30 Minuten am Tag, Android-Handy mit Chrome, möchte die App auf Arabisch. Benutzt den Madani-Mushaf mit 604 Seiten und hört Mishary Alafasy.
- **Nils (später):** iPhone, App auf Deutsch, Anfänger. Für ihn reicht vorerst, dass die App auf Deutsch läuft. Eigene Anfängerinhalte kommen später.

Jede Person hat ihr eigenes Handy. Es gibt deshalb **keine Profile und keine Konten**. Jedes Gerät hat seinen eigenen Lernstand und seine eigenen Einstellungen.

## Ziele

1. Jeden Tag einen fertigen Plan für die eingestellte Zeit (Standard 30 Minuten): Festigen, Wiederholen, Neu lernen.
2. Vortragen ohne Text, Fehler im Wortlaut erkennen (ausgelassene, falsche, vertauschte, zusätzliche Wörter), die betroffenen Stellen zeigen und das richtige Wort von Alafasy vorspielen.
3. Sichtbarer Fortschritt im Mushaf (604 Seiten) und Stellen, die oft falsch sind, automatisch öfter wiederholen.
4. Motivation über einen Lernpfad und eine Serie von Lerntagen, ruhig und würdevoll.
5. Läuft auf Android und iPhone, lässt sich auf den Startbildschirm legen, Arabisch (von rechts nach links) und Deutsch.

## Nicht-Ziele (vorerst)

- Tajwid oder Aussprache bewerten. Die Erkennung prüft nur den Wortlaut.
- Arabisch-Anfängerkurs für Nils.
- Online-Konto, Synchronisierung zwischen Geräten, Lehrer-Funktionen.
- Handschrift-Erkennung (mauretanische Methode, Idee für später).
- Andere Qaris oder andere Mushaf-Ausgaben.

## Was auf keinen Fall passieren darf

- **Bestrafen statt helfen:** keine Herzen, keine Leben, kein „verloren“. Ein Fehler in einer Aya ist ein Hinweis zum Üben, keine Niederlage. Keine Comicfiguren, kein Konfetti.
- **Falsche Korrekturen am Koran:** Die App zeigt den Text nie verändert an und behauptet nie etwas über Tajwid. Wenn sie unsicher ist, zeigt sie die Stelle an und spielt sie vor, statt den Fehler zu benennen.
- **Daten verlassen das Handy:** Aufnahmen und Lernstand bleiben auf dem Gerät.
- **Zu kompliziert für sie:** große Knöpfe, wenige Schritte, alles auf Arabisch.

## Rahmenbedingungen

- Nur Web-Technik, kein Server. Hosting kostenlos auf GitHub Pages.
- Die Spracherkennung läuft im Browser. Das Modell wird einmalig geladen (ca. 140 MB), danach funktioniert die Prüfung offline.
- Getestet wird zuerst auf ihrem Android-Handy (Chrome) und auf Nils' iPhone (Safari).
- Text und Audio stammen aus freien Quellen (siehe unten). Die App ist nur für die private Nutzung in der Familie gedacht.

## Ansätze, die erwogen wurden

1. **Installierbare Web-App, alles bleibt auf dem Gerät, Sicherung als Datei** – gewählt. Ein Code für Android und iPhone, keine Kosten, keine Anmeldung, offline nutzbar. Nachteil: Wer das Handy wechselt oder die Browserdaten löscht, verliert den Lernstand. Das fängt der Sicherungs-Knopf auf.
2. **Wie 1, zusätzlich mit Online-Speicher (z. B. Supabase)** – verworfen fürs Erste. Bringt automatische Sicherung, braucht aber eine Anmeldung, mehr Wartung, und die Daten liegen auf einem fremden Server. Lässt sich später nachrüsten.
3. **Echte Apps für Play Store und App Store** – verworfen. Zwei Apps, Store-Gebühren, für iOS fehlt das bezahlte Apple-Konto. Zu viel Aufwand für zwei Personen.

Nils hat sich für Ansatz 1 mit Sicherungs-Knopf entschieden.

## Was entschieden ist

### Technik

- Installierbare Web-App (PWA) mit **Svelte** und Vite *(meine Wahl)*. Service Worker für die Offline-Nutzung.
- Lernstand, Fehlerprotokoll und Einstellungen liegen in **IndexedDB** auf dem Gerät.
- **Sicherung:** Im Profil gibt es „Sicherung speichern“ (lädt eine JSON-Datei herunter, über das Teilen-Menü z. B. an WhatsApp schickbar) und „Sicherung laden“. Nach dem Laden wird angezeigt, was übernommen wurde, und vor dem Überschreiben wird nachgefragt.
- Spracherkennung: Tarteel-Whisper, im Browser über transformers.js, **WebGPU wenn möglich, sonst WASM** (im Test zehnmal schneller mit WebGPU). Welches Modell es wird, hängt von ihrem Handy-Test ab (siehe „Noch offen“). Standard bis dahin: das größere Modell (`whisper-base-ar-quran`, q4).
- Der Wortvergleich übernimmt die erprobte Logik aus dem Test (`spike/compare.mjs`): Vokalzeichen entfernen, Schreibweisen vereinheitlichen, wortweise ausrichten, ähnliche Schreibvarianten tolerieren.
- Code in `~/Documents/Claude/Code/Hafiz-App` als eigenes Git-Repo `nace27/hafiz-app` (öffentlich, für GitHub Pages; darin liegen keine persönlichen Daten). Der Ordner `spike/` bleibt ein eigenes Repo und wird im App-Repo ignoriert.

### Inhalte und Quellen

- **Korantext:** Uthmani-Schrift für die Anzeige, vereinfachte Schreibweise (imlaei) für den Vergleich, dazu Seiten- und Zeilennummer jedes Wortes im Madani-Mushaf. Wird beim Bauen der App **einmalig** von der Quran.com-API geholt und als Datei mitgeliefert. Text unverändert, mit Quellenangabe.
- **Audio:** Alafasy pro Aya (EveryAyah) und pro Wort (QuranCDN). Wird beim ersten Abspielen online geladen und danach im Gerät zwischengespeichert, damit bereits gehörte Stellen offline funktionieren.
- **Schrift für den Korantext:** eine Schrift, die Uthmani-Text korrekt darstellt, z. B. KFGQPC Uthmanic Hafs oder Amiri Quran. Die genaue Wahl trifft, wer die App baut, nach Test auf Android und iPhone.

### Aussehen

Mischung aus den Entwürfen (`.superpowers/brainstorm/…/mischung.html`):

- **Farben:** Lapis-Blau und Gold, dazu Türkis für „erledigt/in Arbeit“ und ein gedämpftes Rot für „wackelt“. Zwei Varianten:
  - Dunkel: Hintergrund `#16233F`, Flächen `#1E2E52`, Schrift `#F3EAD7`, Gold `#D9AE4F`, Türkis `#4FB3A5`.
  - Hell: Hintergrund `#EDF1F7`, Flächen `#FFFFFF`, Schrift `#16233F`, Gold `#C99A33`, Türkis `#2F8F82`.
- **Hell/Dunkel-Schalter** im Profil: Automatisch (folgt dem Handy, Standard), Hell, Dunkel.
- **Schrift:** Reem Kufi für Überschriften, IBM Plex Sans Arabic für alles andere (deckt Arabisch und Deutsch ab).
- Dicke, „drückbare“ Stationen und Knöpfe wie auf einem Lernpfad. Große Bedienflächen.
- Auf Arabisch ist das ganze Layout gespiegelt (von rechts nach links).

### Bildschirme

Unten drei Reiter: **Heute · Mushaf · Profil**.

1. **Heute:** oben Überschrift und Serie („12 Tage“), darunter die Woche als Balkenreihe und ein kleiner Ring „18 von 30 Min“. Darunter der Lernpfad mit den Stationen des Tages: **Festigen → Wiederholen → Neu lernen → Tag geschafft**. Die aktuelle Station leuchtet golden und zeigt, was dran ist (z. B. „Al-Qalam 1–15 · 10 Min“). Erledigte Stationen sind türkis mit Haken. Die Stationen gehen der Reihe nach, aber man darf eine Station auch überspringen.
2. **Mushaf:** Raster aus 604 Kästchen (30 Spalten = Juz, 20 Zeilen = Seiten), Farben: sitzt (Gold), in Arbeit (Türkis), wackelt (Rot), noch nicht gelernt (gedämpft). Darunter drei Kennzahlen (Juz fertig, Tage in Folge, Stunden gelernt) und die Liste **„Hier lohnt sich Wiederholen“** mit den Stellen mit den meisten Fehlern. Antippen einer Stelle startet eine kurze Wiederholung dieser Stelle.
3. **Profil:** Sprache (Arabisch/Deutsch), Hell/Dunkel, tägliche Lernzeit, Sicherung speichern/laden, Startpunkt ändern, Info zu Quellen.
4. **Erster Start (einmalig):** Sprache wählen → was schon auswendig sitzt (Auswahl nach Juz und Suren, Juz Amma als Vorschlag) → tägliche Lernzeit → womit es weitergeht (Vorschlag: Juz 29 ab Al-Mulk) → Modell laden (mit Hinweis „im WLAN“, Fortschrittsbalken).
5. **Lern-Bildschirm** (gemeinsam für alle Stationen): Aya-Text groß, Knopf „Alafasy anhören“, Knopf „Text verdecken“, Knopf „Vortragen“/„Fertig“. Danach das Ergebnis.
6. **Ergebnis:** Der Text erscheint, problematische Wörter sind markiert (falsch/fehlt). Antippen spielt das Wort von Alafasy. Darunter: „Meine Aufnahme anhören“, „Nochmal“, „Weiter“. Außerdem **„Das war richtig“**: Wenn die Erkennung sich geirrt hat, kann man das Ergebnis korrigieren. Dann zählt es nicht als Fehler.

### Lernmethode (Sabaq · Sabqi · Manzil)

- **Tagesaufteilung:** die eingestellte Zeit zu je einem Drittel auf Festigen (Manzil), Wiederholen (Sabqi) und Neu lernen (Sabaq). Zeiten sind Richtwerte, keine harten Grenzen.
- **Neu lernen (Sabaq):** Portion standardmäßig **5–7 Zeilen** im Madani-Mushaf, an Aya-Grenzen gerundet. Ablauf je Aya: anhören (Standard 3×) → mit Text vortragen → ohne Text vortragen. Dann werden die Ayat verkettet (1, 1–2, 1–3 …). Zum Schluss wird die ganze Portion ohne Text vorgetragen. Fehler werden **erst am Ende** jedes Vortrags gezeigt. Eine Portion gilt als gelernt, wenn sie einmal ohne Fehler vorgetragen wurde. Dann wandert sie ins Wiederholen.
- **Wiederholen (Sabqi):** der Stoff der letzten ca. 30 Tage, täglich ein Teil davon, die jüngsten Portionen am häufigsten. Danach wandert er ins Festigen.
- **Festigen (Manzil):** alles Ältere, einschließlich dem, was schon beim Start auswendig sitzt, im Wechsel, sodass alles regelmäßig drankommt. Stellen mit Fehlern kommen früher wieder.
- **Mushaf-Farben:** „sitzt“ = im Festigen und zuletzt ohne Fehler; „in Arbeit“ = im Neu lernen oder Wiederholen; „wackelt“ = in den letzten Wiederholungen mehrfach Fehler.
- **Serie:** Ein Tag zählt, wenn mindestens eine Station erledigt wurde. Ein verpasster Tag setzt die Serie zurück, aber ohne Strafe und ohne negative Meldung.

### Erkennung im Ablauf

- Aufnahme mit dem Mikrofon, Prüfung erst nach „Fertig“. Lange Vorträge werden in 30-Sekunden-Stücken verarbeitet.
- Ergebnis pro Wort: richtig, fehlt, falsch. Die Art des Fehlers wird nicht benannt, weil sie im Test oft falsch erkannt wurde.
- Jeder Fehler wird mit Aya, Wortposition und Datum gespeichert. Daraus ergeben sich „wackelt“ und „Hier lohnt sich Wiederholen“.
- Die letzte Aufnahme bleibt nur bis zur nächsten Aufnahme erhalten (für „Meine Aufnahme anhören“) und wird nie hochgeladen.

### Weitere Festlegungen *(meine Entscheidungen, aus der Bauenden-Prüfung)*

- **Reihenfolge des neuen Stoffs:** nach dem gewählten Startpunkt der Reihe nach innerhalb des Juz, danach das vorherige Juz von vorn (29 → 28 → 27 …). Startpunkt im Profil änderbar.
- **Portion nicht geschafft:** Wird eine Portion nicht fehlerfrei vorgetragen, bleibt sie am nächsten Tag die Neu-lernen-Station. Es kommt kein neuer Stoff dazu.
- **Verpasste Tage:** Es entsteht kein Rückstau. Der Plan nimmt einfach die nächsten fälligen Stellen und streckt die Abstände.
- **Wiederholen und Festigen** laufen seitenweise (Madani-Seite). Eine Aya, die über eine Seitengrenze geht, gehört zur Seite, auf der sie beginnt. Der Text ist dort standardmäßig verdeckt.
- **Vor dem Modell-Download:** Anhören und Lesen funktionieren sofort. Vortragen mit Prüfung wird freigeschaltet, sobald das Modell geladen ist.
- **Startbildschirm-Hinweis:** Beim ersten Start erklärt die App, wie man sie auf den Startbildschirm legt. Auf dem iPhone schützt das auch den Lernstand davor, dass Safari ihn nach längerer Nichtnutzung löscht.
- **Arabische Texte der Oberfläche:** schreibe ich, möglichst neutral formuliert. Deine Schwiegermutter kann sie gegenlesen.

## Noch offen

- **Ihr Handy-Test** mit der Testseite (nace27.github.io/hafiz-test). Ergebnis entscheidet:
  - Welches Modell (größer/kleiner) und ob WebGPU auf ihrem Handy läuft.
  - Wie viele Fehlalarme bei ihrer Stimme auftreten. Bei vielen Fehlalarmen braucht der Vergleich mehr Toleranz oder einen zweiten Prüfdurchgang.
- „Ja“ bei der Frage nach Vorwissen: Gemeint ist vermutlich Juz Amma. Wird beim ersten Start ohnehin abgefragt.

## Was dem Bauenden überlassen bleibt

- Aufbau der Komponenten, Zustandsverwaltung, Wahl der IndexedDB-Bibliothek und des PWA-Plugins.
- Genaue Parameter der Wiederholungsplanung (wie viel Sabqi/Manzil pro Tag, Abstände), solange sie zu den Regeln oben passen und in einer Datei gesammelt einstellbar sind.
- Teststrategie. Wichtig: Tests ohne Mikrofon über Testaufnahmen wie im Spike.
- Projekt-Doku als `AGENTS.md` und `DOKU.md` im Projektordner.
