import { jsonlText } from "../abzug-gemeinsam.ts";

/*
 * The file a fetch from Personio's API v2 becomes (BAULISTE.md S-704): JSON Lines, a head line and
 * one flat record per line, so every record has a line a finding can name (as Kimai's, S-705). It
 * holds exactly the fields Soll reads, under the names of Personio's API, a nested field by its path
 * (`person.id`, `start.date_time`, `approval.status`; persons-service-api-v2 for persons, the v2
 * clients PK-Consulting/n8n-nodes-personio-hr and ninjaneers-team/pysonio for the periods): no
 * e-mail, no gender, no picture, no custom attributes, no comment, no project. Records are sorted by
 * kind and id, so the same data in Personio gives the same file and the same SHA-256.
 */

export const PERSONIO_FORMAT = "soll-personio-api";
export const PERSONIO_VERSION = 1;

/** The fields kept per kind, each as the path of its value in Personio's record */
export const PERSONIO_FELDER = {
  person: ["id", "first_name", "last_name", "preferred_name"],
  absence_type: ["id", "name", "unit"],
  attendance: ["id", "person.id", "type", "start.date_time", "end.date_time", "approval.status"],
  absence: [
    "id",
    "person.id",
    "absence_type.id",
    "starts_from.date_time",
    "starts_from.type",
    "ends_at.date_time",
    "ends_at.type",
    "approval.status",
  ],
} as const;
export type PersonioArt = keyof typeof PERSONIO_FELDER;
export const PERSONIO_ARTEN = Object.keys(PERSONIO_FELDER) as PersonioArt[];

/** What a fetch got: the period and the records of each kind as the API answered them */
export type PersonioAbzug = { von: string; bis: string } & Record<PersonioArt, readonly unknown[]>;

/** The text of the file: the head line, then each kind sorted by id, each line ending in LF */
export const personioAbzugText = (abzug: PersonioAbzug): string =>
  jsonlText(
    { format: PERSONIO_FORMAT, version: PERSONIO_VERSION, von: abzug.von, bis: abzug.bis },
    PERSONIO_FELDER,
    abzug,
  );
