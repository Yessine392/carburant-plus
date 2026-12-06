// Liste des carburants proposés et leurs libellés.
import type { CodeCarburant } from "./types";

export interface InfoCarburant {
  code: CodeCarburant;
  /** Libellé affiché (« SP95-E10 »…). */
  nom: string;
  /** Libellé court pour les pastilles. */
  court: string;
  /** Description pour aider à choisir. */
  aide: string;
}

export const CARBURANTS: InfoCarburant[] = [
  { code: "gazole", nom: "Gazole", court: "Gazole", aide: "Diesel (B7)" },
  { code: "e10", nom: "SP95-E10", court: "E10", aide: "Essence, la plus répandue" },
  { code: "sp95", nom: "SP95", court: "SP95", aide: "Sans plomb 95 (E5)" },
  { code: "sp98", nom: "SP98", court: "SP98", aide: "Sans plomb 98" },
  { code: "e85", nom: "E85", court: "E85", aide: "Superéthanol" },
  { code: "gplc", nom: "GPLc", court: "GPL", aide: "Gaz de pétrole liquéfié" },
];

export const CODES_CARBURANTS: CodeCarburant[] = CARBURANTS.map((c) => c.code);

export function infoCarburant(code: CodeCarburant): InfoCarburant {
  return CARBURANTS.find((c) => c.code === code) ?? CARBURANTS[0];
}

export function estCodeCarburant(v: unknown): v is CodeCarburant {
  return typeof v === "string" && (CODES_CARBURANTS as string[]).includes(v);
}
