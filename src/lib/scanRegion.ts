export interface Rect { x: number; y: number; w: number; h: number }

/**
 * Porta il riquadro di scansione, misurato sullo schermo, nelle coordinate del fotogramma video.
 * Il video riempie l'area visibile tagliando i bordi in eccesso (object-fit: cover).
 * [frame] e [view] sono rettangoli sullo schermo; vw e vh la risoluzione del video.
 */
export function frameInVideo(frame: Rect, view: Rect, vw: number, vh: number): Rect {
  const scale = Math.max(view.w / vw, view.h / vh);
  const offX = (vw * scale - view.w) / 2, offY = (vh * scale - view.h) / 2;
  const x = Math.max(0, (frame.x - view.x + offX) / scale);
  const y = Math.max(0, (frame.y - view.y + offY) / scale);
  return { x, y, w: Math.min(vw - x, frame.w / scale), h: Math.min(vh - y, frame.h / scale) };
}
