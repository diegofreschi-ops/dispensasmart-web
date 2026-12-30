import { describe, expect, it } from "vitest";
import { buildCsv, CSV_HEADER } from "../src/lib/csv";
import { epochDayOf } from "../src/lib/dates";
import { emptyProduct, type Product } from "../src/lib/model";

const today = epochDayOf(2026, 12, 30);
const ms = new Date(2026, 11, 30, 12).getTime();
const mk = (x: Partial<Product>): Product => ({ ...emptyProduct(), addedAt: ms, updatedAt: ms, updatedBy: "", ...x });

describe("export CSV", () => {
  it("righe, ordine ed eliminati esclusi", () => {
    const csv = buildCsv([
      mk({ name: "Pasta", brand: "Barilla", packageSize: "500 g", quantity: 2, location: "DISPENSA", expiryEpochDay: today + 9, barcode: "8076800195057", nutriscore: "a", updatedBy: "Anna" }),
      mk({ name: "Mozzarella", location: "FRIGO", expiryEpochDay: today + 12, openedAt: ms, openedExpiryEpochDay: today + 1 }),
      mk({ name: "Eliminato", expiryEpochDay: today, deletedAt: ms }),
    ], today);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n").filter(Boolean);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(CSV_HEADER.join(";"));
    expect(lines[1]).toBe("Mozzarella;;;1;Frigo;31/12/2026;1;11/01/2027;Sì;30/12/2026;31/12/2026;;;;;30/12/2026;30/12/2026;");
    expect(lines[2]).toBe("Pasta;Barilla;500 g;2;Dispensa;08/01/2027;9;08/01/2027;No;;;8076800195057;A;;;30/12/2026;30/12/2026;Anna");
  });
  it("virgolette e separatori", () => {
    const csv = buildCsv([mk({ name: 'Sugo "della nonna"', description: "Pomodoro; basilico\nfresco", expiryEpochDay: today })], today);
    expect(csv).toContain('"Sugo ""della nonna"""');
    expect(csv).toContain('"Pomodoro; basilico\nfresco"');
  });
});
