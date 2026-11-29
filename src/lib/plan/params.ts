// Alle Stellschrauben des Planers an einer Stelle.
export const PARAMS = {
  portionMinLines: 5,
  portionMaxLines: 7,
  sabqiWindowDays: 30,
  minutesPerPage: 2.5,
  /** Abstände im Festigen (Tage); bei Fehler zurück auf Stufe 0 */
  manzilIntervals: [3, 7, 14, 30],
  /** Fehler in den letzten 3 Wiederholungen, ab denen eine Seite „wackelt“ */
  shakyThreshold: 2,
  /** Startstufe für Seiten, die beim ersten Start schon sitzen */
  initialManzilStep: 1,
  /** So viele bereits gelernte Seiten werden pro Tag gestaffelt fällig */
  initialPagesPerDay: 4,
}
