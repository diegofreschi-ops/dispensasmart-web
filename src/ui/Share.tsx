import { useState } from "preact/hooks";
import * as cloud from "../lib/cloud";
import { repo, setPrefs, useStore, type SyncState } from "../lib/store";
import { back, Dialog, showSnack } from "./common";
import { Icon, type IconName } from "./Icon";

const AVATAR = ["#1F9D6B", "#FF8A3D", "#4AA8FF", "#B36BFF", "#F0524F"];

export function Share() {
  const { prefs, members, sync } = useStore();
  const [name, setName] = useState(prefs.userName);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const localCount = repo.localCount();

  const saveName = () => {
    const n = name.trim();
    setPrefs({ userName: n });
    if (prefs.household && n) cloud.updateName(prefs.household, n);
  };
  const requireName = () => {
    const n = name.trim();
    if (!n) { setError("Scrivi il tuo nome: lo vedranno gli altri membri"); return null; }
    setPrefs({ userName: n });
    return n;
  };
  async function run(block: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(null);
    try { await block(); }
    catch (e) {
      setError(e instanceof cloud.InvalidCodeError ? "Nessuna dispensa trovata con questo codice"
        : (e as Error).message === "timeout" ? "Il server non risponde: controlla la connessione"
        : "Operazione non riuscita: controlla la connessione e riprova");
    } finally { setBusy(false); }
  }
  const create = () => { const n = requireName(); if (!n) return; run(async () => {
    const c = await cloud.createHousehold(n); repo.moveLocalToCloud(c); setPrefs({ household: c });
  }); };
  const join = () => {
    const n = requireName(); if (!n) return;
    if (cloud.normalizeCode(code).length !== 9) { setError("Il codice è formato da 9 caratteri, es. K7M-Q2X-9PA"); return; }
    run(async () => { const c = await cloud.joinHousehold(code, n); repo.moveLocalToCloud(c); setPrefs({ household: c }); setCode(""); });
  };
  const leave = () => run(async () => {
    const h = prefs.household!; await repo.copyCloudToLocal(h); await cloud.leaveHousehold(h); setPrefs({ household: null });
  });

  const note = (verbo: string) => localCount === 0 ? null : localCount === 1
    ? `Il prodotto che hai su questo dispositivo verrà ${verbo}o nella dispensa condivisa.`
    : `I ${localCount} prodotti che hai su questo dispositivo verranno ${verbo}i nella dispensa condivisa.`;

  const NameField = (
    <label class="field">
      <span>Il tuo nome</span>
      <div class="row" style={{ border: "1px solid var(--outline-strong)", borderRadius: 14, paddingLeft: 12 }}>
        <span class="muted"><Icon name="person" /></span>
        <input style={{ border: 0, boxShadow: "none" }} value={name} maxLength={30} autoCapitalize="words"
          onInput={(e) => { setName(e.currentTarget.value); setError(null); }} onBlur={saveName} />
      </div>
      <div class="hint">Gli altri vedranno chi ha aggiunto o modificato un prodotto</div>
    </label>
  );

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={back} aria-label="Indietro"><Icon name="back" /></button>
        <h1>Dispensa condivisa</h1>
      </div>
      <div class="page">
        {!prefs.household ? (
          <>
            <div class="hero">
              <div style={{ fontSize: 40 }}>👨‍👩‍👧‍👦</div>
              <h2>Una dispensa per tutta la famiglia</h2>
              <div style={{ opacity: .9 }}>Crea una dispensa condivisa e invia il codice ai tuoi familiari: vedrete tutti gli stessi prodotti, aggiornati in tempo reale, su iPhone e Android.</div>
            </div>
            {NameField}
            {error && <div class="err-box"><Icon name="warning" />{error}</div>}
            <section class="section">
              <div class="row"><div class="disc40" style={{ background: "var(--green)" }}><Icon name="homeAdd" /></div><b>Crea una dispensa condivisa</b></div>
              <div class="muted" style={{ marginTop: 8 }}>Otterrai un codice da inviare ai familiari.</div>
              {note("spostat") && <div class="small muted">{note("spostat")}</div>}
              <button class="btn" style={{ marginTop: 12 }} disabled={busy} onClick={create}>{busy ? <div class="spinner" /> : "Crea dispensa condivisa"}</button>
            </section>
            <section class="section">
              <div class="row"><div class="disc40" style={{ background: "var(--orange)" }}><Icon name="key" /></div><b>Hai ricevuto un codice?</b></div>
              <label class="field" style={{ marginTop: 12 }}>
                <input class="code" style={{ fontSize: 22, letterSpacing: 2 }} placeholder="K7M-Q2X-9PA" value={code} maxLength={14}
                  autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellcheck={false}
                  onInput={(e) => { setCode(e.currentTarget.value.toUpperCase()); setError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") join(); }} enterKeyHint="go" />
              </label>
              {note("aggiunt") && <div class="small muted" style={{ marginTop: 6 }}>{note("aggiunt")}</div>}
              <button class="btn orange-tonal" style={{ marginTop: 12 }} disabled={busy} onClick={join}>Unisciti</button>
            </section>
          </>
        ) : (
          <>
            <CodeCard code={prefs.household} />
            <SyncRow sync={sync} />
            <section class="section">
              <b>Membri ({members.length})</b>
              <div style={{ marginTop: 12 }}>
                {members.length === 0 && <span class="muted">Caricamento…</span>}
                {members.map((m, i) => <span class="member"><i style={{ background: AVATAR[i % AVATAR.length] }}>{(m[0] ?? "?").toUpperCase()}</i>{m || "Senza nome"}</span>)}
              </div>
            </section>
            {NameField}
            {error && <div class="err-box"><Icon name="warning" />{error}</div>}
            <button class="btn danger" disabled={busy} onClick={() => setConfirmLeave(true)}><Icon name="logout" />Esci dalla dispensa condivisa</button>
          </>
        )}
      </div>
      {confirmLeave && (
        <Dialog onClose={() => setConfirmLeave(false)}>
          <h2>Uscire dalla dispensa condivisa?</h2>
          <div class="muted">Su questo dispositivo resterà una copia dei prodotti, ma non vedrai più le modifiche degli altri. Potrai rientrare con il codice.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirmLeave(false)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => { setConfirmLeave(false); leave(); }}>Esci</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function CodeCard({ code }: { code: string }) {
  const pretty = cloud.formatCode(code);
  const text = `Unisciti alla nostra dispensa su Dispensa Smart!\nApri l'app → icona famiglia → "Hai ricevuto un codice?" e inserisci:\n\n${pretty}\n\niPhone: ${location.origin + location.pathname}`;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* annullato */ } }
    else { await navigator.clipboard?.writeText(text); showSnack("Messaggio copiato"); }
  };
  return (
    <div class="hero" style={{ textAlign: "center" }}>
      <div style={{ opacity: .85, fontWeight: 600, fontSize: 14 }}>Codice della dispensa</div>
      <div class="code" style={{ margin: "6px 0" }}>{pretty}</div>
      <div class="small" style={{ opacity: .85 }}>Invialo a chi vuoi far entrare</div>
      <div class="row" style={{ justifyContent: "center", marginTop: 14 }}>
        <button class="btn white sm" onClick={share}><Icon name="share" />Invia codice</button>
        <button class="btn ghost-white sm" onClick={async () => { await navigator.clipboard?.writeText(pretty); showSnack("Codice copiato"); }}><Icon name="copy" />Copia</button>
      </div>
    </div>
  );
}

function SyncRow({ sync }: { sync: SyncState }) {
  const [icon, text, color]: [IconName, string, string] = typeof sync === "object" ? ["warning", sync.error, "var(--coral)"]
    : sync === "synced" ? ["cloudDone", "Tutto sincronizzato", "var(--green)"]
    : sync === "pending" ? ["cloudUp", "Invio delle modifiche in corso…", "var(--orange)"]
    : sync === "offline" ? ["cloudOff", "Sei offline: le modifiche verranno inviate appena torna la rete", "var(--orange)"]
    : ["cloudOff", "Collegamento in corso…", "var(--muted)"];
  return <div class="info-box" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}><span style={{ color }}><Icon name={icon} /></span><span class="small">{text}</span></div>;
}
