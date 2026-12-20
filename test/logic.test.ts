import { describe, expect, it } from "vitest";
import { parseExpiry } from "../src/lib/dateParser";
import { epochDayOf, epochDayOfMillis, todayEpochDay } from "../src/lib/dates";
import { suggestIcon } from "../src/lib/foodIcons";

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
    "Fette biscottate": "🍞", "Biscotti frollini": "🍪", "Nutella": "🍫", "Gelato alla vaniglia": "🍨",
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
