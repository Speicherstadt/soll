/** Whether a role (several with commas) books project time: every one but a device's (rollen.ts) */
export const rolleBucht = (rolle: string): boolean =>
  rolle.split(",").some((teil) => teil.trim() !== "" && teil.trim() !== "geraet");
