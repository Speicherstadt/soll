import { plusTage, type Tag, wochenbeginn } from "@soll/arbeitszeit";
import type { Auswertung } from "../projekte/auswertungDaten.ts";
import { gesamtMinuten, verlaufVon } from "../projekte/auswertungVerlauf.ts";

/** Monday to Sunday of the week a day lies in, the span to ask the evaluation for */
export const wochenSpanne = (tag: Tag): { von: Tag; bis: Tag } => {
  const von = wochenbeginn(tag);
  return { von, bis: plusTage(von, 6) };
};

/**
 * What a person booked per day of a week and in all, counted as the evaluation counts (#140): by
 * working day, a running booking once it is stopped. An owner's evaluation holds everyone's
 * bookings, so the person's own are taken out of it.
 */
export const wocheVon = (auswertung: Omit<Auswertung, "summe">, nutzerId: string) => {
  const buchungen = auswertung.buchungen.filter((b) => b.person.nutzerId === nutzerId);
  const tage = verlaufVon({ ...auswertung, buchungen }).balken.map((balken) => ({
    tag: balken.von,
    minuten: gesamtMinuten(balken),
  }));
  return { tage, minuten: tage.reduce((summe, tag) => summe + tag.minuten, 0) };
};
