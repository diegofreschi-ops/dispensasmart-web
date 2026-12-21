import { useState } from "preact/hooks";
import { epochDayOfMillis, formatShort, todayEpochDay } from "../lib/dates";
import { iconOf } from "../lib/foodIcons";
import { effectiveExpiry, isDeleted, LOCATIONS, locationOf, type Product } from "../lib/model";
import { repo, useStore } from "../lib/store";
import { back, Dialog, FoodIconTile, showSnack } from "./common";
import { Icon } from "./Icon";

function deletedLabel(p: Product) {
  const d = epochDayOfMillis(p.deletedAt);
  const ago = todayEpochDay() - d;
  if (ago <= 0) return "Eliminato oggi";
  if (ago === 1) return "Eliminato ieri";
  const date = formatShort(d);
  const year = String(new Date().getFullYear());
  return "Eliminato il " + (date.endsWith(year) ? date.slice(0, -year.length).trim() : date);
}

export function Trash() {
  const { products } = useStore();
  const list = (products ?? []).filter(isDeleted).sort((a, b) => b.deletedAt - a.deletedAt);
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmOne, setConfirmOne] = useState<Product | null>(null);

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={back} aria-label="Indietro"><Icon name="back" /></button>
        <h1>Eliminati</h1>
        {list.length > 0 && (
          <button class="danger-btn" onClick={() => setConfirmAll(true)}><Icon name="deleteSweep" size={22} />Svuota</button>
        )}
      </div>

      {products !== null && list.length === 0 ? (
        <div class="empty">
          <div class="bubble">🗑️</div>
          <h2>Nessun prodotto eliminato</h2>
          <div class="muted">I prodotti che elimini dalla dispensa restano qui finché non li cancelli definitivamente.</div>
        </div>
      ) : (
        <div class="page" style={{ gap: 10 }}>
          <div class="muted" style={{ padding: "0 8px" }}>Puoi riportare un prodotto in dispensa oppure cancellarlo per sempre.</div>
          {list.map((p) => {
            const l = LOCATIONS[locationOf(p.location)];
            const sub = [p.brand, `${l.emoji} ${l.label}`, `scad. ${formatShort(effectiveExpiry(p))}`].filter(Boolean).join(" · ");
            return (
              <div class="trash-card" key={p.id}>
                <FoodIconTile icon={iconOf(p)} size={52} />
                <div class="grow">
                  <div class="name ellipsis">{p.name}</div>
                  <div class="small muted ellipsis">{sub}</div>
                  <div class="small muted bold ellipsis">{deletedLabel(p)}{p.updatedBy ? ` da ${p.updatedBy}` : ""}</div>
                </div>
                <button class="trash-btn restore" aria-label="Ripristina"
                  onClick={() => { repo.untrash(p); showSnack(`"${p.name}" riportato in dispensa`); }}>
                  <Icon name="restoreTrash" />
                </button>
                <button class="trash-btn forever" aria-label="Elimina definitivamente" onClick={() => setConfirmOne(p)}>
                  <Icon name="deleteForever" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {confirmOne && (
        <Dialog onClose={() => setConfirmOne(null)}>
          <h2>Eliminare definitivamente?</h2>
          <div class="muted">"{confirmOne.name}" verrà cancellato per sempre e non potrà essere recuperato.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirmOne(null)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }}
              onClick={() => { repo.deleteForever(confirmOne); setConfirmOne(null); }}>Elimina</button>
          </div>
        </Dialog>
      )}
      {confirmAll && (
        <Dialog onClose={() => setConfirmAll(false)}>
          <h2>Svuotare gli eliminati?</h2>
          <div class="muted">
            {list.length === 1 ? "1 prodotto verrà cancellato per sempre e non potrà essere recuperato."
              : `${list.length} prodotti verranno cancellati per sempre e non potranno essere recuperati.`}
          </div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirmAll(false)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }}
              onClick={() => { list.forEach((p) => repo.deleteForever(p)); setConfirmAll(false); }}>Svuota</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
