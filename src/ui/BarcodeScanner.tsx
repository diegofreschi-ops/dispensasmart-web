import { useMemo, useRef, useState } from "preact/hooks";
import { BarcodeDetector, setZXingModuleOverrides } from "barcode-detector/pure";
import { BarcodeConfirmer } from "../lib/barcodeConfirmer";
import { CameraView, cropToFrame, vibrate } from "./Camera";
import { Dialog } from "./common";
import { Icon } from "./Icon";

// Il motore di lettura (wasm) è servito dall'app stessa, non da un CDN
setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? new URL("vendor/zxing_reader.wasm", document.baseURI).href : prefix + path),
});

export function BarcodeScanner({ onResult, onClose, onManual, title = "Scansiona il codice", manualLabel = "Inserisci a mano" }: {
  onResult: (code: string) => void; onClose: () => void; onManual?: () => void; title?: string; manualLabel?: string;
}) {
  const detector = useMemo(() => new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"] }), []);
  const confirmer = useMemo(() => new BarcodeConfirmer(), []);
  const done = useRef(false);
  const canvas = useRef(document.createElement("canvas"));
  const [progress, setProgress] = useState(0);
  const [uncertain, setUncertain] = useState<string | null>(null);
  const finish = (code: string) => { if (done.current) return; done.current = true; vibrate(); onResult(code); };

  return (
    <>
      <CameraView title={title} frameHeight="44vw" interval={120} paused={uncertain !== null} onClose={onClose} onFrame={async (v) => {
        if (done.current || uncertain !== null) return;
        // solo l'area del riquadro evidenziato, non tutta l'inquadratura
        const area = cropToFrame(v, canvas.current, 1600);
        if (!area) return;
        const codes = await detector.detect(area);
        const c = codes.find((x) => x.rawValue?.trim());
        const r = confirmer.add(c?.rawValue, c?.format ?? "", Date.now());
        if (r.kind === "confirmed") { setProgress(3); finish(r.value); }
        else if (r.kind === "progress") setProgress(r.count);
        else if (r.kind === "uncertain") setUncertain(r.candidate);
        else setProgress(0);
      }}>
        <div class="bottom">
          {progress > 0 ? (
            <>
              <div class="scan-dots">{[0, 1, 2].map((i) => <span class={i < progress ? "on" : ""} />)}</div>
              <div style={{ opacity: .9 }}>Lettura in corso… tieni fermo il telefono</div>
            </>
          ) : <div style={{ opacity: .9 }}>Inquadra il codice a barre nel riquadro</div>}
          {onManual && (
            <button class="btn tonal sm" style={{ marginTop: 14 }} onClick={onManual}><Icon name="keyboard" />{manualLabel}</button>
          )}
        </div>
      </CameraView>
      {uncertain !== null && (
        <UncertainDialog candidate={uncertain}
          onUse={(code) => { setUncertain(null); finish(code); }}
          onRetry={() => { confirmer.reset(); setProgress(0); setUncertain(null); }} />
      )}
    </>
  );
}

/** Lettura non confermata: il codice si può confermare, correggere o rileggere. */
function UncertainDialog({ candidate, onUse, onRetry }: { candidate: string; onUse: (c: string) => void; onRetry: () => void }) {
  const [code, setCode] = useState(candidate);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 90 }}>
      <Dialog onClose={onRetry}>
        <h2>Lettura incerta</h2>
        <div class="muted">Non riesco a leggere il codice con sicurezza. Controlla che corrisponda ai numeri stampati sotto le barre, e correggilo se serve.</div>
        <label class="field" style={{ marginTop: 14 }}>
          <input class="code" style={{ fontSize: "calc(22px * var(--ts, 1))", letterSpacing: 2, width: "100%" }} inputMode="numeric" value={code}
            aria-label="Codice a barre" onInput={(e) => setCode(e.currentTarget.value.replace(/[^0-9A-Za-z-]/g, ""))} />
        </label>
        <div class="actions">
          <button class="text-btn" onClick={onRetry}>Riprova</button>
          <button class="text-btn" disabled={!code.trim()} onClick={() => onUse(code.trim())}>Usa questo codice</button>
        </div>
      </Dialog>
    </div>
  );
}
