// Einfache WASM-Laufzeit für WebKit (iPhone, Safari). Die normale (WebGPU-fähige) Laufzeit braucht dort
// bis zu 2,6 GB Speicher, dann beendet iOS die Seite („ist wiederholt ein Problem aufgetreten").
// Messwerte: DOKU.md, Abschnitt Spracherkennung.
import mjs from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url'
import wasm from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'

export const WEBKIT_WASM_PATHS = { mjs, wasm }
/** Ohne Graph-Optimierung hält die Laufzeit die Gewichte nicht doppelt (kostet etwa 30 % Tempo). */
export const WEBKIT_SESSION_OPTIONS = { graphOptimizationLevel: 'disabled' as const }
