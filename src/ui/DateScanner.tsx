import { useEffect, useRef, useState } from "preact/hooks";
import type { Worker } from "tesseract.js";
import { parseExpiry, type ParseResult } from "../lib/dateParser";
import { daysLabel, formatLong, formatShort, todayEpochDay } from "../lib/dates";
import { CameraView, vibrate } from "./Camera";
import { Icon } from "./Icon";

/** Legge la data stampata sulla confezione con l'OCR (Tesseract, eseguito sul dispositivo). */
export function DateScanner({ onResult, onClose, onBack, backLabel = "Indietro" }: { onResult: (epochDay: number) => void; onClose: () => void; onBack?: () => void; backLabel?: string }) {
  const worker = useRef<Worker | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  const canvas = useRef(document.createElement("canvas"));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { createWorker } = await import("tesseract.js");
        const base = new URL("vendor/", document.baseURI).href;
        const w = await createWorker("eng", 1, {
          workerPath: base + "tesseract-worker.min.js",
          corePath: base + "tesseract-core",
          langPath: base + "lang",
        });
        await w.setParameters({ tessedit_char_whitelist: "0123456789/.-:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz " });
        if (cancelled) { w.terminate(); return; }
        worker.current = w;
        setReady(true);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => { cancelled = true; worker.current?.terminate(); };
  }, []);

  /** Ritaglia la zona del riquadro, in scala di grigi e con più contrasto. */
  function crop(v: HTMLVideoElement): HTMLCanvasElement {
    const vw = v.videoWidth, vh = v.videoHeight;
    const rect = v.getBoundingClientRect();
    const scale = Math.max(rect.width / vw, rect.height / vh); // object-fit: cover
    const offX = (vw * scale - rect.width) / 2, offY = (vh * scale - rect.height) / 2;
    const fw = rect.width * 0.8, fh = rect.width * 0.32;
    const fx = rect.width * 0.1, fy = rect.height * 0.45 - fh / 2;
    const sx = (fx + offX) / scale, sy = (fy + offY) / scale, sw = fw / scale, sh = fh / scale;
    const c = canvas.current;
    const outW = Math.min(1400, Math.round(sw * 1.5));
    c.width = outW; c.height = Math.round(outW * (sh / sw));
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.filter = "grayscale(1) contrast(1.6)";
    ctx.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }

  return (
    <CameraView title="Scansiona la scadenza" frameHeight="32vw" interval={350} onClose={onClose} paused={!ready || !!result}
      onFrame={async (v) => {
        const w = worker.current;
        if (!w || result) return;
        const { data } = await w.recognize(crop(v));
        const r = parseExpiry(data.text);
        if (!r) { last.current = null; return; }
        // La stessa data deve essere letta due volte di fila per evitare letture errate
        if (r.best === last.current) { vibrate(); setResult(r); setSelected(r.best); }
        last.current = r.best;
      }}>
      {(!ready || loadError) && !result && (
        <div class="msg">
          {!loadError && <div class="spinner" />}
          <div>{loadError ? "Impossibile caricare il lettore di testo: controlla la connessione e riprova." : "Preparazione del lettore di testo… (la prima volta può richiedere qualche secondo)"}</div>
        </div>
      )}
      {!result && (
        <div class="bottom">
          <div style={{ fontWeight: 600 }}>Inquadra la data stampata sulla confezione</div>
          <div class="small" style={{ opacity: .75, marginTop: 4 }}>es. 15/03/2027 · 15.03.27 · 15 MAR 2027 · 03/2027</div>
          {onBack && <button class="btn tonal sm" style={{ marginTop: 14 }} onClick={onBack}><Icon name="back" />{backLabel}</button>}
        </div>
      )}
      {result && selected !== null && (
        <div class="result-sheet">
          <div class="row" style={{ color: "var(--green)", fontWeight: 600, fontSize: "calc(14px * var(--ts, 1))" }}><Icon name="calendar" size={20} />Data trovata</div>
          <div style={{ fontSize: "calc(24px * var(--ts, 1))", fontWeight: 800, marginTop: 6 }}>{formatLong(selected)}</div>
          <div class="muted">{daysLabel(selected - todayEpochDay())}</div>
          {result.monthOnly && <div class="small muted">Sulla confezione c'è solo mese e anno: uso l'ultimo giorno del mese.</div>}
          {result.all.length > 1 && (
            <>
              <div class="small" style={{ marginTop: 10 }}>Ho letto più date, scegli quella di scadenza:</div>
              <div class="row" style={{ marginTop: 6, flexWrap: "wrap", gap: 8 }}>
                {result.all.slice(0, 3).map((d) => (
                  <button class={"chip" + (d === selected ? " on orange" : "")} onClick={() => setSelected(d)}>{formatShort(d)}</button>
                ))}
              </div>
            </>
          )}
          <div class="row" style={{ marginTop: 16 }}>
            <button class="btn outline" style={{ flex: 1 }} onClick={() => { setResult(null); last.current = null; }}><Icon name="refresh" />Riprova</button>
            <button class="btn" style={{ flex: 1.4 }} onClick={() => onResult(selected)}><Icon name="check" />Usa questa data</button>
          </div>
        </div>
      )}
    </CameraView>
  );
}
