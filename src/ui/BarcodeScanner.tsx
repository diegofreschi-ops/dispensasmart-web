import { useMemo, useRef } from "preact/hooks";
import { BarcodeDetector, setZXingModuleOverrides } from "barcode-detector/pure";
import { CameraView, vibrate } from "./Camera";
import { Icon } from "./Icon";

// Il motore di lettura (wasm) è servito dall'app stessa, non da un CDN
setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? new URL("vendor/zxing_reader.wasm", document.baseURI).href : prefix + path),
});

export function BarcodeScanner({ onResult, onClose, onManual }: { onResult: (code: string) => void; onClose: () => void; onManual?: () => void }) {
  const detector = useMemo(() => new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"] }), []);
  const done = useRef(false);
  return (
    <CameraView title="Scansiona il codice" frameHeight="44vw" onClose={onClose} onFrame={async (v) => {
      if (done.current) return;
      const codes = await detector.detect(v);
      const value = codes.find((c) => c.rawValue?.trim())?.rawValue;
      if (value && !done.current) { done.current = true; vibrate(); onResult(value); }
    }}>
      <div class="bottom">
        <div style={{ opacity: .9 }}>Inquadra il codice a barre nel riquadro</div>
        {onManual && (
          <button class="btn tonal sm" style={{ marginTop: 14 }} onClick={onManual}><Icon name="keyboard" />Inserisci a mano</button>
        )}
      </div>
    </CameraView>
  );
}
