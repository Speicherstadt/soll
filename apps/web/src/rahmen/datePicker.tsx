import { DatePicker as Basis, type DatePickerProps } from "@soll/ui";
import { m } from "../paraglide/messages.js";

/** Why a date field refuses its text, as the browser says it at the field */
const FEHLER: DatePickerProps["fehler"] = {
  format: (form) => m.datum_ungueltig({ form }),
  min: (tag) => m.datum_fruehestens({ tag }),
  max: (tag) => m.datum_spaetestens({ tag }),
};

/** The date field of `@soll/ui` with the texts of the app */
export const DatePicker = (props: Omit<DatePickerProps, "fehler">) => (
  <Basis {...props} fehler={FEHLER} />
);
