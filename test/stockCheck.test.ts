import { describe, expect, it } from "vitest";
import { emptyProduct, type Product } from "../src/lib/model";
import { corrections, markFound, pendingOf, startCheck, unmark } from "../src/lib/stockCheck";

const mk = (x: Partial<Product>): Product => ({ ...emptyProduct(), ...x });
const a = mk({ id: "a", name: "Latte", location: "FRIGO", expiryEpochDay: 10 });
const b = mk({ id: "b", name: "Yogurt", quantity: 3, location: "FRIGO", expiryEpochDay: 5 });
const c = mk({ id: "c", name: "Pasta", location: "DISPENSA", expiryEpochDay: 1 });
const d = mk({ id: "d", name: "Vecchio", location: "FRIGO", expiryEpochDay: 1, deletedAt: 1 });

describe("controllo giacenze", () => {
  it("avvio per posizione, dal primo che scade", () => {
    expect(startCheck([a, b, c, d], "FRIGO").ids).toEqual(["b", "a"]);
    expect(startCheck([a, b, c, d], null).ids).toEqual(["c", "b", "a"]);
  });
  it("trovati, rimasti e quantità", () => {
    let s = markFound(markFound(startCheck([a, b, c], null), "b", 2), "c", 1);
    const all = [a, b, c, mk({ id: "nuovo", name: "Aggiunto dopo" })];
    expect(pendingOf(s, all)).toEqual([a]);
    expect(corrections(s, all)).toEqual([{ p: b, qty: 2 }]);
    s = unmark(s, "c");
    expect(pendingOf(s, all)).toEqual([c, a]);
    // un prodotto eliminato nel frattempo non conta più
    expect(pendingOf(s, [a, b, { ...c, deletedAt: 5 }])).toEqual([a]);
  });
});
