import { anlegen, json, PZ } from "./projektzeit-testhilfen.ts";
import { type Person, stand, um } from "./stoppuhr-testhilfen.ts";
import { baustelle, tageFrage, unterschreiben } from "./stundennachweis-testhilfen.ts";

/** Helpers for the tests of the evaluation of project time (#140) */

export const AW = `${PZ}/auswertung`;

export const NOVEMBER = { von: "2026-11-01", bis: "2026-11-30" };

export const auswerten = (person: Person, frage: Record<string, string>, pfad = "") =>
  person.anfrage(`${AW}${pfad}?${new URLSearchParams(frage).toString()}`);

export const auswertung = async (person: Person, frage: Record<string, string> = NOVEMBER) => {
  const antwort = await auswerten(person, frage);
  if (antwort.status !== 200)
    throw new Error(`auswertung ${antwort.status}: ${await antwort.text()}`);
  return json(antwort) as Promise<{
    buchungen: Record<string, unknown>[];
    summe: Record<string, number>;
  }>;
};

/**
 * The building site of the Stundennachweis at 18:00 on 20.11.2026, with money: Montage at 85.00 €
 * from 1.11.; Sandra's Montage on 18.11. (60 min) billed at it; then Montage for Sandra at
 * 100.00 € from 1.11.; the report on 19. to 20.11. signed (Sandra's Montage 8:00–11:30 and
 * Jonas's Fahrt 12:00–12:45). Sandra's Werkstatt 13:00–14:00 has no order.
 */
export const abgerechneteBaustelle = async () => {
  const b = await baustelle();
  await anlegen(b.weber, "/saetze", {
    taetigkeitId: b.montage.taetigkeitId,
    gueltigAb: "2026-11-01",
    centProStunde: 8_500,
  });
  const achtzehnter = (
    (await stand(b.sandra, "tag=2026-11-18")).buchungen as { buchungId: string }[]
  )[0]?.buchungId;
  const abgerechnet = await b.weber.anfrage(`${PZ}/buchungen/abrechnen`, {
    body: { buchungIds: [achtzehnter] },
  });
  if (abgerechnet.status !== 200) throw new Error(`abrechnen ${abgerechnet.status}`);
  await anlegen(b.weber, "/saetze", {
    taetigkeitId: b.montage.taetigkeitId,
    nutzerId: b.sandra.nutzerId,
    gueltigAb: "2026-11-01",
    centProStunde: 10_000,
  });
  const nachweis = await unterschreiben(b.weber, tageFrage(b.projekt.projektId));
  if (nachweis.status !== 201) throw new Error(`nachweis ${nachweis.status}`);
  return b;
};

export { json, um };
