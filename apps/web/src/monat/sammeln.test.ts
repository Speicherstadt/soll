import { describe, expect, it } from "vitest";
import { nacheinander, ohneMail } from "./sammeln.ts";

const personen = ["lea", "tom", "yusuf"].map((nutzerId) => ({ nutzerId, name: nutzerId }));
const zu = (mail: string) => ({ ok: true as const, status: 201, daten: { mail } });
const nein = (fehler: string) => ({ ok: false as const, status: 409, fehler });

describe("closing months one after another (#213)", () => {
  it("goes on after a refusal and names the person with the reason", async () => {
    const ergebnis = await nacheinander(
      personen,
      async (id) => (id === "tom" ? nein("bestaetigung_fehlt") : zu("gesendet")),
      () => true,
    );
    expect(ergebnis).toEqual([
      { nutzerId: "lea", name: "lea", ok: true, mail: "gesendet" },
      { nutzerId: "tom", name: "tom", ok: false, fehler: "bestaetigung_fehlt" },
      { nutzerId: "yusuf", name: "yusuf", ok: true, mail: "gesendet" },
    ]);
  });

  it("asks for one at a time and stops when told to", async () => {
    const gefragt: string[] = [];
    const fertig: number[] = [];
    const ergebnis = await nacheinander(
      personen,
      async (id) => {
        gefragt.push(id);
        await Promise.resolve();
        expect(gefragt.length).toBe(fertig.length);
        return zu("gesendet");
      },
      (n) => {
        fertig.push(n);
        return n < 2;
      },
    );
    expect(gefragt).toEqual(["lea", "tom"]);
    expect(fertig).toEqual([0, 1, 2]);
    expect(ergebnis).toHaveLength(2);
  });

  it("collects whose time sheet did not go out", async () => {
    const ergebnis = await nacheinander(
      personen,
      async (id) => zu(id === "lea" ? "gesendet" : "keine_adresse"),
      () => true,
    );
    expect([...ohneMail(ergebnis)]).toEqual([["keine_adresse", ["tom", "yusuf"]]]);
  });
});
