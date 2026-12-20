/** A booking of the evaluation of project time (#140), as the CSV and the PDF write it */
export type ProjektzeitZeile = {
  tag: string;
  beginn: number;
  ende: number;
  minuten: number;
  notiz: string;
  person: string;
  kunde: { name: string; nummer: string } | null;
  auftrag: { name: string; nummer: string } | null;
  taetigkeit: string;
  abrechenbar: boolean;
  stand: "offen" | "im_nachweis" | "abgerechnet";
  /** Rate and amount only for whoever keeps the orders; null: none (not billable, nicht hinterlegt) */
  centProStunde?: number | null;
  cent?: number | null;
};
