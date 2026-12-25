import type { Daten, ressourcen } from "../abfragen/schluessel.ts";
import { vormonat } from "../monat/zeilen.ts";
import { DEMO_PERSONEN, mitUhr } from "./demoDaten.ts";

type Zeile = Daten<typeof ressourcen.monatsuebersicht>["personen"][number];

/** The months closed from the list since the page loaded, as `monat/nutzerId` */
const geschlossen = new Map<string, number>();

const SALDO: Record<string, number> = { jonas: 188, anna: 45, sandra: -138, max: 215, leon: 0 };

/** The demo's list of everyone's month (#213): one closed, two ready, one with a finding, one open */
export const demoUebersicht = (monat: string): Daten<typeof ressourcen.monatsuebersicht> => {
  const vorbei = monat <= vormonat(Date.now());
  const am = Date.now() - 2 * 24 * 60 * 60 * 1000;
  const personen = DEMO_PERSONEN.map(({ nutzerId, name }): Zeile => {
    const zu =
      geschlossen.get(`${monat}/${nutzerId}`) ?? (vorbei && nutzerId === "sandra" ? am : null);
    const bestaetigt = vorbei && nutzerId !== "leon";
    const verstoesse = nutzerId === "max" ? 1 : 0;
    return {
      nutzerId,
      name,
      bestaetigung: bestaetigt ? { am, gueltig: true } : null,
      abgeschlossenAm: zu,
      offeneTage: [],
      abschliessbarAb: null,
      verstoesse,
      hinweise: 0,
      saldoMinuten: SALDO[nutzerId] ?? 0,
      gesammelt: bestaetigt && zu === null && verstoesse === 0,
    };
  });
  return {
    monat,
    vorbei,
    personen: personen.sort((a, b) => a.name.localeCompare(b.name, "de")),
  };
};

/** Closes a month of the demo's list; no mail goes out */
export const demoAbschliessen = (body: Record<string, unknown>) => {
  geschlossen.set(`${body.monat}/${body.nutzerId}`, Date.now());
  return { mail: "nicht_eingerichtet" };
};

/** Today in the demo business (#138) */
export const demoHeute = (): Daten<typeof ressourcen.betriebHeute> => {
  const staende: Daten<typeof ressourcen.betriebHeute>["personen"][number][] = [
    { nutzerId: "jonas", name: "Jonas Weber", stand: "arbeitet", zeit: mitUhr(7, 30) },
    { nutzerId: "anna", name: "Anna Brandt", stand: "pause", zeit: mitUhr(9, 0) },
  ];
  const bekannt = new Set(staende.map(({ nutzerId }) => nutzerId));
  return {
    personen: [
      ...staende,
      ...DEMO_PERSONEN.filter(({ nutzerId }) => !bekannt.has(nutzerId)).map(
        ({ nutzerId, name }) => ({ nutzerId, name, stand: "nicht_da" as const, zeit: null }),
      ),
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
    offen: [],
    befunde: [],
    antraege: 1,
    unbestaetigt: { monat: vormonat(Date.now()), anzahl: 2 },
  };
};
