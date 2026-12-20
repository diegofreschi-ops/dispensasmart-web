import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./Icon";

/** Fotocamera posteriore a schermo intero. [onFrame] viene chiamata ripetutamente con il video pronto. */
export function CameraView({ title, frameHeight, onFrame, interval = 200, children, onClose, paused }: {
  title: string; frameHeight: string; onFrame: (v: HTMLVideoElement) => Promise<void> | void; interval?: number;
  children?: ComponentChildren; onClose: () => void; paused?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);
  const [torch, setTorch] = useState(false);
  const frameCb = useRef(onFrame); frameCb.current = onFrame;
  const pausedRef = useRef(paused); pausedRef.current = paused;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (stop) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        setTrack(stream.getVideoTracks()[0]);
        const loop = async () => {
          if (stop) return;
          if (!pausedRef.current && v.readyState >= 2) { try { await frameCb.current(v); } catch { /* fotogramma ignorato */ } }
          setTimeout(loop, interval);
        };
        loop();
      } catch (e) {
        setError((e as Error).name === "NotAllowedError"
          ? "Serve l'accesso alla fotocamera. Consentilo nelle impostazioni del browser (su iPhone: Impostazioni › Safari › Fotocamera)."
          : "Fotocamera non disponibile su questo dispositivo.");
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const canTorch = !!track && "torch" in ((track.getCapabilities?.() ?? {}) as Record<string, unknown>);
  const toggleTorch = () => {
    const on = !torch;
    track?.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).then(() => setTorch(on)).catch(() => {});
  };

  return (
    <div class="camera">
      <video ref={video} playsInline muted autoPlay />
      {!error && <div class="frame" style={{ top: `calc(45% - ${frameHeight} / 2)`, height: frameHeight }} />}
      {error && <div class="msg"><Icon name="warning" /><div>{error}</div></div>}
      <div class="top">
        <button class="icon-btn" onClick={onClose} aria-label="Chiudi"><Icon name="close" /></button>
        <div class="grow" style={{ textAlign: "center", fontWeight: 600 }}>{title}</div>
        {canTorch ? <button class="icon-btn" onClick={toggleTorch} aria-label="Torcia"><Icon name="flash" /></button> : <div style={{ width: 44 }} />}
      </div>
      {children}
    </div>
  );
}

let vibrateOk = true;
export const vibrate = () => { if (vibrateOk) try { navigator.vibrate?.(60); } catch { vibrateOk = false; } };
