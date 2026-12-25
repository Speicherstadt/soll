// Checked by `tsc -b` (the run itself only passes): the answers of the API take their types from
// the routes on the server, so an answer that changes there turns tsc red here (#135)
import { describe, expectTypeOf, it } from "vitest";
import type { MitgliedMitName } from "../../../server/src/modules/mitglieder/index.ts";
import type { OfflineStand } from "../../../server/src/modules/terminal/index.ts";
import type { RoutenAntwort } from "../../../server/src/routes/antworttyp.ts";
import type { datevRouten } from "../../../server/src/routes/datev.ts";
import type { importRouten } from "../../../server/src/routes/importe.ts";
import type { kioskRouten } from "../../../server/src/routes/kiosk.ts";
import type { terminalRouten } from "../../../server/src/routes/terminals.ts";
import type { zeitRouten } from "../../../server/src/routes/zeiten.ts";
import { type Antwort, api, type Route, route } from "../api.ts";
import type { Daten, ressourcen } from "./schluessel.ts";

type Geraet = Daten<typeof ressourcen.terminalGeraete>["terminals"][number];
type Person = Daten<typeof ressourcen.personen>["personen"][number];
type Projekt = Daten<typeof ressourcen.projekte>["projekte"][number];

describe("the types of the API's answers", () => {
  it("are unknown from api() until a route gives them one", () => {
    expectTypeOf(api).returns.resolves.toEqualTypeOf<Antwort<unknown>>();
  });

  it("come with a resource from its route on the server", () => {
    expectTypeOf<Geraet["offline"]>().toEqualTypeOf<OfflineStand>();
    expectTypeOf<Person>().toEqualTypeOf<{
      nutzerId: string;
      name: string;
      frueher: boolean;
      rolle: MitgliedMitName["rolle"] | null;
      modellId: string | null;
    }>();
  });

  it("are not those of a copy that left out a field", () => {
    type Kopie = {
      luecken: { von: number; bis: number }[];
      abgelehnt: { nummer: number; grund: string; art: string; geraetZeitpunkt: number }[];
    };
    expectTypeOf<Geraet["offline"]>().not.toEqualTypeOf<Kopie>();
    expectTypeOf<Geraet["offline"]["abgelehnt"][number]>().toHaveProperty("empfangenAm");
    // @ts-expect-error the server always sends `offline`, it is never left out
    expectTypeOf<Geraet>().toEqualTypeOf<Omit<Geraet, "offline"> & { offline?: OfflineStand }>();
  });

  it("keep what only some get and what a route answers after a refusal made before", () => {
    // the euros of an order, for whoever keeps the orders (routes/projekte.ts)
    expectTypeOf<Projekt>().toHaveProperty("budgetCent");
    // a refusal as a plain Response would leave the preview of an import without a type
    expectTypeOf<RoutenAntwort<typeof importRouten, "/vorschau", "$post">>().toHaveProperty(
      "spalten",
    );
  });

  it("are given by route() only, never by a bare path", () => {
    // @ts-expect-error a path alone names no route, so it gives no type
    const ziel: Route<{ beliebig: true }> = { pfad: "/api/v1/arbeitszeit/personen" };
    expectTypeOf(ziel.pfad).toBeString();
  });

  it("need a path the route on the server has", () => {
    // @ts-expect-error the group of routes has no such path
    route<typeof zeitRouten, "/gibt-es-nicht">("/api/v1/arbeitszeit/gibt-es-nicht");
    // @ts-expect-error the path has to end like the route's
    route<typeof zeitRouten, "/personen">("/api/v1/arbeitszeit/tag");
    // @ts-expect-error a route answers only its own methods
    route<typeof terminalRouten, "/geraete", "$delete">("/api/v1/terminal/geraete");
  });

  it("need an answer the route on the server gives a type", () => {
    // @ts-expect-error GET /export answers a plain Response, whose body Hono does not know
    route<typeof datevRouten, "/export">("/api/v1/arbeitszeit/datev/export");
    // @ts-expect-error /koppeln answers POST only, and a method left out means $get
    route<typeof kioskRouten, "/koppeln">("/api/v1/kiosk/koppeln");
  });
});
