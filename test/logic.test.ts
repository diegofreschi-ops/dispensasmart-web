import { describe, expect, it } from "vitest";
import { parseExpiry } from "../src/lib/dateParser";
import { epochDayOf, epochDayOfMillis, todayEpochDay } from "../src/lib/dates";
import { iconText, suggestIcon } from "../src/lib/foodIcons";

const today = epochDayOf(2026, 12, 20);
const p = (s: string) => parseExpiry(s, today)?.best ?? null;
const d = epochDayOf;

describe("parser date (stessi casi dell'app Android)", () => {
  it("formati numerici", () => {
    expect(p("Da consumarsi preferibilmente entro il 15/03/2027")).toBe(d(2027, 3, 15));
    expect(p("SCAD. 5/3/2027")).toBe(d(2027, 3, 5));
    expect(p("15.03.2027")).toBe(d(2027, 3, 15));
    expect(p("15-03-27")).toBe(d(2027, 3, 15));
    expect(p("15 03 2027 L4523")).toBe(d(2027, 3, 15));
    expect(p("02/01/27")).toBe(d(2027, 1, 2));
  });
  it("mese testuale", () => {
    expect(p("Entro il 28 DIC 2026")).toBe(d(2026, 12, 28));
    expect(p("03FEB27")).toBe(d(2027, 2, 3));
    expect(p("10 settembre 2027")).toBe(d(2027, 9, 10));
  });
  it("solo mese e anno", () => {
    const r = parseExpiry("Da consumarsi preferibilmente entro fine 08/2027", today)!;
    expect(r.best).toBe(d(2027, 8, 31));
    expect(r.monthOnly).toBe(true);
    expect(p("TMC fine FEB 2028")).toBe(d(2028, 2, 29));
  });
  it("errori OCR", () => {
    expect(p("1O/O1/2O27")).toBe(d(2027, 1, 10));
    expect(p("I5/O5/2027")).toBe(d(2027, 5, 15));
    expect(p("18/O8/2O27")).toBe(d(2027, 8, 18));
  });
  it("sceglie la più lontana e scarta le implausibili", () => {
    expect(p("PROD 01/12/2026 SCAD 01/06/2027")).toBe(d(2027, 6, 1));
    expect(p("Lotto 12345678")).toBeNull();
    expect(p("31/02/2027")).toBeNull();
    expect(p("12/05/1999")).toBeNull();
    expect(p("Tel 02 1234 5678")).toBeNull();
  });
});

describe("icone (stessi casi dell'app Android)", () => {
  const cases: Record<string, string> = {
    "Latte intero": "🥛", "Latte parzialmente scremato UHT": "🥛", "Mozzarella di bufala": "🧀",
    "Parmigiano Reggiano 24 mesi": "🧀", "Yogurt greco alla fragola": "🥣", "Uova fresche": "🥚", "Burro": "🧈",
    "Petto di pollo": "🍗", "Prosciutto cotto": "🥓", "Macinato di manzo": "🥩", "Salmone affumicato": "🐟",
    "Tonno all'olio d'oliva": "🐟", "Gamberetti sgusciati": "🦐", "Succo di mela": "🧃", "Mele Golden": "🍎",
    "Banane": "🍌", "Fragole": "🍓", "Passata di pomodoro": "🥫", "Pomodorini datterini": "🍅",
    "Spinaci surgelati": "🥬", "Insalata di riso": "🥗", "Zucchine": "🥒", "Ceci lessati": "🌱",
    "Pasta Spaghetti n.5": "🍝", "Tortellini prosciutto crudo": "🥟", "Riso Carnaroli": "🍚", "Pancarrè": "🍞",
    "Fette biscottate": "🍞", "Biscotti frollini": "🍪", "Nutella": "🫙:marrone", "Gelato alla vaniglia": "🍨",
    "Patatine classiche": "🍟", "Olio extravergine di oliva": "🍶", "Caffè macinato": "☕", "Acqua naturale": "💧",
    "Birra Moretti": "🍺", "Pizza margherita surgelata": "🍕", "Würstel di pollo": "🌭", "Minestrone surgelato": "🥬",
    "Crocchette per gatti": "🐾", "Prodotto misterioso": "🍽️",
  };
  it("suggerisce l'icona giusta", () => {
    const wrong = Object.entries(cases).filter(([n, e]) => suggestIcon(n).emoji !== e).map(([n, e]) => `${n}: ${e} ≠ ${suggestIcon(n).emoji}`);
    expect(wrong).toEqual([]);
  });
  it("usa la descrizione", () => expect(suggestIcon("Galbanino", "Formaggio a pasta filata").emoji).toBe("🧀"));
});

it("epochDayOfMillis usa il giorno locale", () => {
  expect(epochDayOfMillis(Date.now())).toBe(todayEpochDay());
  expect(epochDayOfMillis(Date.now() - 86_400_000)).toBe(todayEpochDay() - 1);
});

import { BarcodeConfirmer, isValidBarcode } from "../src/lib/barcodeConfirmer";
describe("lettura codice a barre", () => {
  it("cifra di controllo", () => {
    expect(isValidBarcode("8076800195057", "ean_13")).toBe(true);
    expect(isValidBarcode("8076800195058", "ean_13")).toBe(false);
    expect(isValidBarcode("96385074", "ean_8")).toBe(true);
    expect(isValidBarcode("036000291452", "upc_a")).toBe(true);
    expect(isValidBarcode("04252614", "upc_e")).toBe(true);
    expect(isValidBarcode("04252615", "upc_e")).toBe(false);
    expect(isValidBarcode("ABC-123", "code_128")).toBe(true);
  });
  it("conferma dopo 3 letture uguali", () => {
    const c = new BarcodeConfirmer();
    expect(c.add("8076800195057", "ean_13", 0)).toEqual({ kind: "progress", value: "8076800195057", count: 1, required: 3 });
    expect(c.add("8076800195058", "ean_13", 100).kind).toBe("progress"); // scartata
    expect(c.add("4006381333931", "ean_13", 200)).toMatchObject({ value: "4006381333931", count: 1 });
    expect(c.add("8076800195057", "ean_13", 300)).toMatchObject({ count: 2 });
    expect(c.add("8076800195057", "ean_13", 400)).toEqual({ kind: "confirmed", value: "8076800195057" });
  });
  it("lettura incerta dopo 4 secondi", () => {
    const c = new BarcodeConfirmer();
    c.add("8076800195057", "ean_13", 0); c.add("4006381333931", "ean_13", 1000); c.add("4006381333931", "ean_13", 2000);
    expect(c.add(null, "", 3000).kind).toBe("progress");
    expect(c.add(null, "", 4000)).toEqual({ kind: "uncertain", candidate: "4006381333931" });
    c.reset(); expect(c.add(null, "", 5000).kind).toBe("ignored");
  });
});

describe("icone bevande", () => {
  it("suggerimenti", () => {
    const cases: [string, string][] = [
      ["Vino rosso Chianti Classico", "🍷"], ["Nero d'Avola Sicilia DOC", "🍷"], ["Vino bianco Falanghina", "🥂"],
      ["Pinot Grigio delle Venezie", "🥂"], ["Prosecco Superiore DOCG", "🍾"], ["Spumante Brut", "🍾"],
      ["Birra Peroni", "🍺"], ["Ichnusa non filtrata", "🍺"], ["Succo ACE Santal", "🧃"], ["Spremuta d'arancia", "🧃"],
      ["Crodino", "🍹"], ["Aperol Spritz pronto", "🍹"], ["Red Bull", "🥤"],
      ["Yogurt Müller", "🥣"], ["Rosette di pane", "🍞"], ["Alette di pollo", "🍗"],
    ];
    expect(cases.filter(([n, e]) => suggestIcon(n, "").emoji !== e).map(([n]) => n)).toEqual([]);
  });
});

import { iconSuggestions } from "../src/lib/foodIcons";
describe("icone suggerite multiple", () => {
  const sug = (n: string, d = "") => iconSuggestions(n, d).map((i) => i.emoji).join("");
  it("in ordine di parola, come su Android", () => {
    expect(sug("Tortellini al prosciutto crudo e parmigiano")).toBe("🥟🥓🧀");
    expect(sug("Succo di mela e carota").startsWith("🧃🍎🥕")).toBe(true);
    expect(sug("Insalata di pollo")).toBe(suggestIcon("Insalata di pollo").emoji + "🍗");
    expect(sug("Galbanino", "Formaggio a pasta filata").startsWith("🧀")).toBe(true);
    const one = iconSuggestions("Birra Peroni");
    expect(one[0].emoji).toBe("🍺");
    expect(one.length >= 4 && one.every((i) => i.category === one[0].category)).toBe(true);
    expect(iconSuggestions("Prodotto misterioso")).toEqual([]);
  });
});

import { findSimilar } from "../src/lib/similar";
import { daysLeft, effectiveExpiry, emptyProduct, fromData } from "../src/lib/model";

describe("prodotti simili", () => {
  const mk = (id: string, name: string, extra: Record<string, unknown> = {}) => ({ ...emptyProduct(), id, name, ...extra });
  const all = [
    mk("1", "Spaghetti n.5", { barcode: "8076800195057", expiryEpochDay: 20 }),
    mk("2", "Pasta Barilla", { barcode: "8076800195057", expiryEpochDay: 10 }),
    mk("3", "Spaghetti n.5", { expiryEpochDay: 5 }),
    mk("4", "Latte intero", { expiryEpochDay: 8 }),
    mk("5", "  latte   INTERO ", { expiryEpochDay: 3 }),
    mk("6", "Latte intero", { barcode: "123", expiryEpochDay: 1, deletedAt: 1 }),
    mk("7", "Latte intero fresco", { expiryEpochDay: 2 }),
  ];
  it("con il codice: solo lo stesso codice a barre", () => {
    const r = findSimilar(all, "Spaghetti n.5", "8076800195057", "1");
    expect(r.map((m) => m.product.id)).toEqual(["2"]);
    expect(r[0].sameBarcode).toBe(true);
  });
  it("senza codice: stesso identico nome", () => {
    expect(findSimilar(all, "Latte intero", "", "4").map((m) => m.product.id)).toEqual(["5"]);
  });
  it("niente se vuoto", () => { expect(findSimilar(all, "  ", "", null)).toEqual([]); });
});

describe("scadenza a confezione aperta", () => {
  const base = { ...emptyProduct(), name: "Latte", expiryEpochDay: 1010, openedExpiryEpochDay: 1003 };
  it("chiusa: vale l'etichetta", () => { expect(effectiveExpiry(base)).toBe(1010); expect(daysLeft(base, 1000)).toBe(10); });
  it("aperta: vale la scadenza a confezione aperta", () => { const p = { ...base, openedAt: 1 }; expect(effectiveExpiry(p)).toBe(1003); expect(daysLeft(p, 1000)).toBe(3); });
  it("mai oltre l'etichetta", () => expect(effectiveExpiry({ ...base, openedAt: 1, openedExpiryEpochDay: 1020 })).toBe(1010));
  it("dati vecchi senza campo: parte dall'etichetta", () => expect(fromData("x", { name: "a", expiryEpochDay: 500, openedAt: 3 }).openedExpiryEpochDay).toBe(500));
  it("ordinamento dei simili per scadenza effettiva", () => {
    const a = { ...base, id: "a", barcode: "1", expiryEpochDay: 2000, openedExpiryEpochDay: 1001, openedAt: 1 };
    const b = { ...base, id: "b", barcode: "1", expiryEpochDay: 1500 };
    expect(findSimilar([b, a], "", "1", null).map((m) => m.product.id)).toEqual(["a", "b"]);
  });
});

describe("vasetti di vetro", () => {
  it("suggerimenti come nell'app Android", () => {
    const cases: Record<string, string> = {
      "Sugo al basilico": "🫙:rosso", "Ragù alla bolognese": "🫙:rosso", "Pesto rosso": "🫙:rosso",
      "Marmellata di fragole": "🫙:rosso", "Confettura extra di albicocche": "🫙:arancione",
      "Marmellata di arance amare": "🫙:arancione", "Miele millefiori": "🫙:giallo",
      "Confettura di mirtilli": "🫙:viola", "Nutella": "🫙:marrone", "Crema di nocciole": "🫙:marrone",
      "Burro di arachidi": "🫙:marrone", "Pesto alla genovese": "🫙:verde", "Olive verdi": "🫙:verde",
      "Capperi sotto sale": "🫙:verde", "Maionese": "🫙:bianco",
      "Miele": "🍯", "Marmellata": "🍯", "Passata di pomodoro": "🥫", "Pelati": "🥫",
      "Olio extravergine di oliva": "🍶", "Cioccolato fondente": "🍫", "Fragole": "🍓",
    };
    expect(Object.entries(cases).filter(([n, e]) => suggestIcon(n).emoji !== e).map(([n]) => n)).toEqual([]);
  });
  it("testo per il Calendario", () => expect(iconText(suggestIcon("Pesto"))).toBe("🫙"));
});

import { frameInVideo } from "../src/lib/scanRegion";
describe("riquadro di scansione", () => {
  it("porta il riquadro nelle coordinate del video (object-fit: cover)", () => {
    // schermo verticale 400x800, video orizzontale 1920x1080: si vede la parte centrale
    const r = frameInVideo({ x: 40, y: 280, w: 320, h: 176 }, { x: 0, y: 0, w: 400, h: 800 }, 1920, 1080);
    const scale = 800 / 1080;
    expect(r.w).toBeCloseTo(320 / scale);
    expect(r.h).toBeCloseTo(176 / scale);
    expect(r.x).toBeCloseTo((40 + (1920 * scale - 400) / 2) / scale);
    expect(r.y).toBeCloseTo(280 / scale);
    // il riquadro è al centro: ignora i lati del fotogramma
    expect(r.x).toBeGreaterThan(600);
    expect(r.x + r.w).toBeLessThan(1320);
  });
  it("non esce dal fotogramma", () => {
    const r = frameInVideo({ x: -10, y: -10, w: 2000, h: 2000 }, { x: 0, y: 0, w: 1000, h: 1000 }, 1000, 1000);
    expect(r.x).toBe(0); expect(r.y).toBe(0); expect(r.w).toBe(1000); expect(r.h).toBe(1000);
  });
});

describe("sacchetti", () => {
  it("suggerisce i sacchetti di semi solo per i nomi specifici", () => {
    const m: Record<string, string> = {
      "Lenticchie rosse": "🛍:semi:rosso", "Lenticchie rosse decorticate": "🛍:semi:arancione", "Mais per popcorn": "🛍:semi:giallo",
      "Fagioli cannellini secchi": "🛍:semi:bianco", "Semi di chia": "🛍:semi:nero", "Lenticchie": "🌱", "Mais dolce": "🌽",
    };
    for (const [n, e] of Object.entries(m)) expect(suggestIcon(n).emoji, n).toBe(e);
    expect(iconText(suggestIcon("Lenticchie verdi"))).toBe("🛍️");
  });
});

describe("etichette reali", () => {
  const today = epochDayOf(2026, 12, 24);
  const cases: [string, [number, number, number]][] = [
    ["15-10-23 l", [2023, 10, 15]],
    ["E 1CONDIMI 01/19\nconsumarsi preferibilmente entro il\n15/10/23", [2023, 10, 15]],
    ["L15/10/2023", [2023, 10, 15]],
    [" preferibilmente entro i:\n30-11-24\nge L 54ZC1\n", [2024, 11, 30]],
    ["L239/20\n08/2021", [2021, 8, 31]],
  ];
  for (const [text, [y, m, d]] of cases) it(JSON.stringify(text), () => expect(parseExpiry(text, today)?.best).toBe(epochDayOf(y, m, d)));
});

describe("latte di conserve", () => {
  it("suggerisce le latte solo per i nomi specifici", () => {
    const m: Record<string, string> = {
      "Pomodori pelati": "🥫:rosso", "Piselli fini": "🥫:verde", "Mais in scatola": "🥫:giallo", "Tonno in scatola": "🥫:blu",
      "Ceci in scatola": "🥫:marrone", "Pelati": "🥫", "Tonno fresco": "🐟", "Mais dolce": "🌽",
    };
    for (const [n, e] of Object.entries(m)) expect(suggestIcon(n).emoji, n).toBe(e);
    expect(iconText(suggestIcon("Piselli fini"))).toBe("🥫");
  });
});

describe("bottigliette", () => {
  it("suggerisce le bottigliette solo per i nomi specifici", () => {
    const m: Record<string, string> = {
      "Aceto balsamico di Modena": "🍶:marrone", "Sciroppo di menta": "🍶:verde", "Olio di semi di girasole": "🍶:giallo",
      "Aceto di mele": "🍶:chiaro", "Olio extravergine di oliva": "🍶", "Aceto": "🍶", "Sciroppo d'acero": "🍯",
    };
    for (const [n, e] of Object.entries(m)) expect(suggestIcon(n).emoji, n).toBe(e);
  });
});
