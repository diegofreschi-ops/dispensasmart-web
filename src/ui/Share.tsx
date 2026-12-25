import { useEffect, useState } from "preact/hooks";
import * as cloud from "../lib/cloud";
import { repo, setPrefs, useStore, watchAccount, type SyncState } from "../lib/store";
import { back, Dialog, showSnack } from "./common";
import { Icon, type IconName } from "./Icon";

const AVATAR = ["#1F9D6B", "#FF8A3D", "#4AA8FF", "#B36BFF", "#F0524F"];

export function Share() {
  const { prefs, members, sync, account } = useStore();
  const [name, setName] = useState(prefs.userName);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [registerMode, setRegisterMode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const localCount = repo.localCount();

  useEffect(() => { watchAccount(); }, []);

  const saveName = () => {
    const n = name.trim();
    setPrefs({ userName: n });
    if (account && n) cloud.updateName(prefs.household, n);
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
      setError(e instanceof cloud.AuthError ? e.message
        : e instanceof cloud.NotSignedInError ? "Accedi con la tua email per condividere la dispensa"
        : e instanceof cloud.InvalidCodeError ? "Nessuna dispensa trovata con questo codice"
        : (e as Error).message === "timeout" ? "Il server non risponde: controlla la connessione"
        : "Operazione non riuscita: controlla la connessione e riprova");
    } finally { setBusy(false); }
  }
  const create = () => { if (!account) return; const n = requireName(); if (!n) return; run(async () => {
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

  /** Dopo l'accesso rientra nella dispensa di questo dispositivo o in quella salvata nel profilo. */
  async function reconnect(saved?: string) {
    const n = name.trim();
    const current = prefs.household;
    if (current) {
      if (!(await cloud.isMember(current))) { try { await cloud.joinHousehold(current, n); } catch { /* codice non più valido */ } }
      else cloud.updateName(current, n);
      setPrefs({ household: current });
      return;
    }
    if (saved && await cloud.isMember(saved)) {
      repo.moveLocalToCloud(saved); setPrefs({ household: saved }); cloud.updateName(saved, n);
    }
  }
  const submitAuth = () => {
    setNotice(null);
    if (!cloud.isValidEmail(email)) { setError("Inserisci un indirizzo email valido"); return; }
    if (password.length < 6) { setError("La password deve avere almeno 6 caratteri"); return; }
    if (registerMode) {
      const n = requireName(); if (!n) return;
      run(async () => { await cloud.register(email, password, n); setPassword(""); await reconnect(); });
    } else {
      run(async () => {
        const { profile } = await cloud.signIn(email, password);
        setPassword("");
        const saved = (profile.name ?? "").trim();
        if (saved) { setName(saved); setPrefs({ userName: saved }); }
        else if (name.trim()) cloud.updateName(null, name.trim());
        await reconnect(profile.household);
      });
    }
  };
  const forgot = () => {
    if (!cloud.isValidEmail(email)) { setError("Scrivi prima la tua email qui sopra"); return; }
    run(async () => { await cloud.resetPassword(email); setNotice("Ti abbiamo inviato un'email per reimpostare la password"); });
  };
  const signOut = () => run(async () => {
    const h = prefs.household;
    if (h) { await repo.copyCloudToLocal(h); setPrefs({ household: null }); }
    await cloud.signOut();
  });

  const note = (verbo: string) => localCount === 0 ? null : localCount === 1
    ? `Il prodotto che hai su questo dispositivo verrà ${verbo}o nella dispensa condivisa.`
    : `I ${localCount} prodotti che hai su questo dispositivo verranno ${verbo}i nella dispensa condivisa.`;

  const nameField = (withHint: boolean) => (
    <label class="field">
      <span>Il tuo nome</span>
      <div class="row" style={{ border: "1px solid var(--outline-strong)", borderRadius: 14, paddingLeft: 12 }}>
        <span class="muted"><Icon name="person" /></span>
        <input style={{ border: 0, boxShadow: "none" }} value={name} maxLength={30} autoCapitalize="words"
          onInput={(e) => { setName(e.currentTarget.value); setError(null); }} onBlur={saveName} />
      </div>
      {withHint && <div class="hint">Puoi cambiarlo quando vuoi: gli altri lo vedono accanto ai prodotti</div>}
    </label>
  );

  const Hero = (
    <div class="hero">
      <div style={{ fontSize: "calc(40px * var(--ts, 1))" }}>👨‍👩‍👧‍👦</div>
      <h2>Una dispensa per tutta la famiglia</h2>
      <div style={{ opacity: .9 }}>Crea una dispensa condivisa e invia il codice ai tuoi familiari: vedrete tutti gli stessi prodotti, aggiornati in tempo reale, su iPhone e Android.</div>
    </div>
  );

  const ErrorBox = error && <div class="err-box"><Icon name="warning" />{error}</div>;

  const AuthCard = (
    <section class="section auth">
      <div class="row"><div class="disc40" style={{ background: "var(--green)" }}><Icon name="account" /></div><b>{registerMode ? "Crea il tuo account" : "Accedi con la tua email"}</b></div>
      <div class="muted" style={{ margin: "8px 0 12px" }}>Per condividere la dispensa serve un account. Sei identificato dalla tua email; il nome che vedono gli altri puoi cambiarlo quando vuoi.</div>
      {registerMode && nameField(false)}
      <label class="field icon-field">
        <span>Email</span>
        <div class="iwrap"><Icon name="email" /><input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off"
          spellcheck={false} value={email} maxLength={100}
          onInput={(e) => { setEmail(e.currentTarget.value.trim()); setError(null); setNotice(null); }} /></div>
      </label>
      <label class="field icon-field">
        <span>Password</span>
        <div class="iwrap"><Icon name="lock" /><input type={showPw ? "text" : "password"} value={password} maxLength={100}
          autoComplete={registerMode ? "new-password" : "current-password"}
          onInput={(e) => { setPassword(e.currentTarget.value); setError(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") submitAuth(); }} enterKeyHint="go" />
          <button type="button" class="icon-btn" aria-label={showPw ? "Nascondi password" : "Mostra password"} onClick={() => setShowPw(!showPw)}>
            <Icon name={showPw ? "eyeOff" : "eye"} /></button></div>
        {registerMode && <div class="hint">Almeno 6 caratteri</div>}
      </label>
      {ErrorBox}
      {notice && <div class="info-box" style={{ background: "color-mix(in srgb, var(--green) 12%, transparent)" }}><span style={{ color: "var(--green)" }}><Icon name="email" /></span><span class="small">{notice}</span></div>}
      <button class="btn" disabled={busy} onClick={submitAuth}>{busy ? <div class="spinner" /> : registerMode ? "Crea account" : "Accedi"}</button>
      {!registerMode && <button class="text-btn center" disabled={busy} onClick={forgot}>Password dimenticata?</button>}
      <div class="auth-switch muted">{registerMode ? "Hai già un account?" : "Non hai ancora un account?"}
        <button class="text-btn" onClick={() => { setRegisterMode(!registerMode); setError(null); setNotice(null); }}><b>{registerMode ? "Accedi" : "Registrati"}</b></button></div>
    </section>
  );

  const AccountCard = account && (
    <section class="section">
      <div class="row">
        <div class="disc40" style={{ background: "var(--green)", color: "#fff", fontWeight: 700 }}>{(name.trim() || account.email)[0]?.toUpperCase()}</div>
        <div style={{ minWidth: 0 }}><div class="small muted">Il tuo account</div><b class="ellipsis">{account.email}</b></div>
      </div>
      <div style={{ marginTop: 12 }}>{nameField(true)}</div>
      <div style={{ textAlign: "right" }}><button class="text-btn" style={{ color: "var(--coral)" }} disabled={busy} onClick={() => setConfirmSignOut(true)}>Esci dall'account</button></div>
    </section>
  );

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={back} aria-label="Indietro"><Icon name="back" /></button>
        <h1>Dispensa condivisa</h1>
      </div>
      <div class="page">
        {account === undefined ? (
          <div class="muted" style={{ textAlign: "center", padding: 24 }}><div class="spinner dark" /></div>
        ) : !account ? (
          <>
            {prefs.household ? (
              <div class="info-box" style={{ background: "color-mix(in srgb, var(--orange) 14%, transparent)" }}>
                <span style={{ color: "var(--orange)" }}><Icon name="account" /></span>
                <span class="small">La dispensa condivisa {cloud.formatCode(prefs.household)} ora identifica i membri con l'indirizzo email. Accedi o crea un account per continuare a usarla.</span>
              </div>
            ) : Hero}
            {AuthCard}
          </>
        ) : !prefs.household ? (
          <>
            {Hero}
            {AccountCard}
            {ErrorBox}
            <section class="section">
              <div class="row"><div class="disc40" style={{ background: "var(--green)" }}><Icon name="homeAdd" /></div><b>Crea una dispensa condivisa</b></div>
              <div class="muted" style={{ marginTop: 8 }}>Otterrai un codice da inviare ai familiari.</div>
              {note("spostat") && <div class="small muted">{note("spostat")}</div>}
              <button class="btn" style={{ marginTop: 12 }} disabled={busy} onClick={create}>{busy ? <div class="spinner" /> : "Crea dispensa condivisa"}</button>
            </section>
            <section class="section">
              <div class="row"><div class="disc40" style={{ background: "var(--orange)" }}><Icon name="key" /></div><b>Hai ricevuto un codice?</b></div>
              <label class="field" style={{ marginTop: 12 }}>
                <input class="code" style={{ fontSize: "calc(22px * var(--ts, 1))", letterSpacing: 2 }} placeholder="K7M-Q2X-9PA" value={code} maxLength={14}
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
                {members.map((m, i) => (
                  <span class="member"><i style={{ background: AVATAR[i % AVATAR.length] }}>{(m.name[0] ?? "?").toUpperCase()}</i>
                    <span><span>{m.name || "Senza nome"}{m.email && m.email.toLowerCase() === account.email.toLowerCase() ? " (tu)" : ""}</span>
                      <small>{m.email || "deve accedere con l'email"}</small></span></span>
                ))}
              </div>
            </section>
            {AccountCard}
            {ErrorBox}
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
      {confirmSignOut && (
        <Dialog onClose={() => setConfirmSignOut(false)}>
          <h2>Uscire dall'account?</h2>
          <div class="muted">{prefs.household
            ? "Su questo dispositivo resterà una copia dei prodotti, ma non vedrai più la dispensa condivisa finché non accedi di nuovo. Resterai comunque membro della dispensa."
            : "Potrai accedere di nuovo con la tua email in qualsiasi momento."}</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirmSignOut(false)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => { setConfirmSignOut(false); signOut(); }}>Esci</button>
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
      <div style={{ opacity: .85, fontWeight: 600, fontSize: "calc(14px * var(--ts, 1))" }}>Codice della dispensa</div>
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
