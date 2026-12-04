import { jsonlText } from "../abzug-gemeinsam.ts";

/*
 * The file a fetch from MOCO's API v1 becomes: JSON Lines like Personio's (personio/abzug.ts), a
 * head line and one flat record per line under the names of MOCO's OpenAPI document
 * (docs.mocoapp.com/api/docs/v1.yaml: GET /users, /users/presences, /schedules). It holds exactly
 * what Soll reads: no e-mail, no address, no IBAN, no comment of an absence (it may name a
 * diagnosis, Art. 9 DSGVO), no home office flag.
 */

export const MOCO_FORMAT = "soll-moco-api";
export const MOCO_VERSION = 1;

/** The fields kept per kind, each as the path of its value in MOCO's record */
export const MOCO_FELDER = {
  user: ["id", "firstname", "lastname"],
  presence: ["id", "date", "from", "to", "user.id"],
  schedule: ["id", "date", "am", "pm", "assignment.code", "assignment.name", "user.id"],
} as const;
export type MocoArt = keyof typeof MOCO_FELDER;

/** What a fetch got: the period and the records of each kind as the API answered them */
export type MocoAbzug = { von: string; bis: string } & Record<MocoArt, readonly unknown[]>;

export const mocoAbzugText = (abzug: MocoAbzug): string =>
  jsonlText(
    { format: MOCO_FORMAT, version: MOCO_VERSION, von: abzug.von, bis: abzug.bis },
    MOCO_FELDER,
    abzug,
  );
