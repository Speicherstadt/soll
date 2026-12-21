import { expect, it } from "vitest";
import { stundenzettelPdf } from "./pdf.ts";
import { pdfText } from "./text.ts";

it("counts the credit in Dauer and Saldo of a row (R-33, #183)", async () => {
  // half a day of leave (4:00 credited) and 5:15 worked against 8:00: Dauer 9:15, Saldo +1:15
  const pdf = await stundenzettelPdf({
    betrieb: "Weber",
    person: "Sandra",
    monat: "2026-05",
    tage: [
      {
        tag: "2026-05-15",
        beginn: Date.parse("2026-05-15T08:00:00+02:00"),
        ende: Date.parse("2026-05-15T13:15:00+02:00"),
        pauseMinuten: 0,
        arbeitsMinuten: 315,
        sollMinuten: 480,
        gutschriftMinuten: 240,
        hinweise: [],
      },
      {
        // a whole day of leave without stamps: Dauer 7:36, Saldo even
        tag: "2026-05-18",
        beginn: null,
        ende: null,
        pauseMinuten: 0,
        arbeitsMinuten: 0,
        sollMinuten: 455,
        gutschriftMinuten: 456,
        hinweise: [],
      },
    ],
    summen: null,
    nichtHinterlegt: [],
    befunde: [],
    gegeneintraege: [],
    bestaetigt: null,
    abgeschlossen: null,
    pruefwert: null,
    pruefseite: "",
  });
  const text = pdfText(pdf);
  expect(text).toContain("9:15");
  expect(text).toContain("+1:15");
  expect(text).toContain("7:36");
});
