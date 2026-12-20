// Copia in public/vendor i file binari (wasm, modello OCR) così l'app non dipende da CDN esterni.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
const out = "public/vendor";
mkdirSync(`${out}/tesseract-core`, { recursive: true });
mkdirSync(`${out}/lang`, { recursive: true });
cpSync("node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", `${out}/zxing_reader.wasm`);
cpSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/tesseract-worker.min.js`);
for (const f of readdirSync("node_modules/tesseract.js-core"))
  if (/lstm\.wasm\.js$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/tesseract-core/${f}`);
cpSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", `${out}/lang/eng.traineddata.gz`);
console.log("vendor copiati");
