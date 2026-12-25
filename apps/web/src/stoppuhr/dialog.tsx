import { tagInBerlin } from "@soll/arbeitszeit";
import { Button, Dialog } from "@soll/ui";
import { createSignal, createUniqueId } from "solid-js";
import { feld } from "../einrichtung/stil.ts";
import { dauerText } from "../einrichtung/werte.ts";
import { m } from "../paraglide/messages.js";
import { Fehler } from "../rahmen/karte.tsx";
import { Auswahl, wahlAus } from "./auswahl.tsx";
import { spanneStart, uhrzeitFeld } from "./dauer.ts";
import { NotizEingabe } from "./notizEingabe.tsx";
import type { BuchungFelder, StoppuhrAktionen, StoppuhrQuelle } from "./quelle.ts";
import { notizAus } from "./start.ts";
import { buchungFehler } from "./text.ts";
import type { Buchung, Luecke } from "./typen.ts";
import { Zeitfelder, zeitEingabe } from "./zeitfelder.tsx";

/**
 * Change a booking, add one by hand on a day, from a proposed begin (HH:MM or empty), or book a gap
 */
export type BuchungBearbeiten =
  | { modus: "aendern"; buchung: Buchung }
  | { modus: "nachtragen"; tag: string; beginn: string }
  | { modus: "luecke"; luecke: Luecke };

/** The dialog to change or add a booking; closes once the server took it and the day shows it */
export const BuchungDialog = (props: {
  bearbeiten: BuchungBearbeiten;
  quelle: StoppuhrQuelle;
  aktionen: StoppuhrAktionen;
  onSchliessen: () => void;
}) => {
  const [offen, setOffen] = createSignal(true);
  const [fehler, setFehler] = createSignal("");
  const id = createUniqueId();
  const buchung = () => (props.bearbeiten.modus === "aendern" ? props.bearbeiten.buchung : null);
  const laeuft = () => buchung()?.ende === null;
  const eingabe = zeitEingabe(() => {
    const bearbeiten = props.bearbeiten;
    if (bearbeiten.modus === "luecke") return spanneStart(bearbeiten.luecke);
    if (bearbeiten.modus === "nachtragen") return { ...bearbeiten, ende: "" };
    const { beginn, ende } = bearbeiten.buchung;
    // with the exact end: a stopwatch forgotten for more than a day keeps its span while the note changes
    if (ende !== null) return spanneStart({ beginn, ende });
    return { tag: tagInBerlin(beginn), beginn: uhrzeitFeld(beginn), ende: "" };
  });
  const absenden = async (event: SubmitEvent) => {
    event.preventDefault();
    const formular = event.currentTarget as HTMLFormElement;
    const daten = new FormData(formular);
    const spanne = eingabe.spanne(daten, laeuft());
    if (spanne === "dauer") return (formular.elements.namedItem("dauer") as HTMLElement).focus();
    if (spanne === null) return setFehler(m.buchung_fehler_zeit());
    const felder: BuchungFelder = { ...wahlAus(daten), ...spanne, notiz: notizAus(daten) };
    const b = buchung();
    const antwort = b
      ? await props.aktionen.aendern(b.buchungId, felder)
      : await props.aktionen.nachtragen(felder);
    if (!antwort.ok) return setFehler(buchungFehler(antwort.fehler));
    setOffen(false);
  };
  return (
    <Dialog
      offen={offen()}
      titel={buchung() ? m.buchung_titel_aendern() : m.buchung_titel_nachtragen()}
      onSchliessen={props.onSchliessen}
    >
      <form class="flex flex-col gap-3" onSubmit={absenden} novalidate>
        <Zeitfelder
          id={id}
          eingabe={eingabe}
          laeuft={laeuft()}
          dauerVorher={(() => {
            const minuten = buchung()?.minuten;
            return minuten ? dauerText(minuten) : "";
          })()}
        />
        <Auswahl
          projekte={props.quelle.projekte()}
          kunden={props.quelle.kunden()}
          taetigkeiten={props.quelle.taetigkeiten()}
          projektId={buchung()?.projektId ?? null}
          taetigkeitId={buchung()?.taetigkeitId}
        />
        <div class="flex flex-col gap-1.5">
          <label for={`${id}-notiz`} class="font-medium">
            {m.stoppuhr_notiz()}
          </label>
          <NotizEingabe
            id={`${id}-notiz`}
            name="notiz"
            class={feld}
            value={buchung()?.notiz ?? ""}
            notizen={props.quelle.notizen()}
          />
        </div>
        <Fehler text={fehler()} />
        <div class="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOffen(false)}>
            {m.abbrechen()}
          </Button>
          <Button type="submit" disabled={props.aktionen.arbeitet()}>
            {m.buchung_speichern()}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
