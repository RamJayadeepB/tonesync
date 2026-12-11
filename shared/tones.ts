/**
 * ToneSync tone-tag vocabulary (spec v1).
 *
 * A tone tag is sender-declared metadata attached to a message. It describes how
 * the sender intends the message to be read. It never changes the message text
 * and it is never inferred automatically.
 *
 * Colours come from the Okabe-Ito colour-blind-safe palette. Colour is never the
 * only signal: every tag always renders with its label and icon too.
 */

export const TONE_SPEC_VERSION = 1;

export type ToneId =
  | "joking"
  | "serious"
  | "sarcastic"
  | "checking"
  | "annoyed"
  | "worried"
  | "excited"
  | "genuine";

export interface ToneDef {
  id: ToneId;
  label: string;
  /** Short explanation shown on hover / to screen readers. */
  meaning: string;
  /** Classic text tone indicator equivalent, for interop with plain-text apps. */
  indicator: string;
  color: string;
  /** 16x16 SVG path markup for the icon. */
  icon: string;
}

export const TONES: readonly ToneDef[] = [
  {
    id: "joking",
    label: "Joking",
    meaning: "Not serious, meant to be funny",
    indicator: "/j",
    color: "#E69F00",
    icon: '<circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 9.5q3 3 6 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  {
    id: "serious",
    label: "Serious",
    meaning: "I mean this literally, please take it seriously",
    indicator: "/srs",
    color: "#0072B2",
    icon: '<rect x="7" y="2" width="2" height="8" rx="1" fill="currentColor"/><circle cx="8" cy="13" r="1.3" fill="currentColor"/>',
  },
  {
    id: "sarcastic",
    label: "Sarcastic",
    meaning: "I mean the opposite of what the words say",
    indicator: "/s",
    color: "#CC79A7",
    icon: '<path d="M2 8c2-4 10-4 12 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="5.5" r="1.4" fill="currentColor"/><path d="M5 12h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  {
    id: "checking",
    label: "Just checking",
    meaning: "A neutral question, no pressure",
    indicator: "/nm",
    color: "#56B4E9",
    icon: '<path d="M5.5 6a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="13" r="1.2" fill="currentColor"/>',
  },
  {
    id: "annoyed",
    label: "Annoyed",
    meaning: "I'm a bit frustrated about this",
    indicator: "/ann",
    color: "#D55E00",
    icon: '<path d="M3 5l4 2M13 5l-4 2M4.5 12q3.5-3 7 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  {
    id: "worried",
    label: "Worried",
    meaning: "I'm concerned and asking because I care",
    indicator: "/wor",
    color: "#8E6BD8",
    icon: '<path d="M8 2c3 4 4.5 6 4.5 8a4.5 4.5 0 0 1-9 0c0-2 1.5-4 4.5-8z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  },
  {
    id: "excited",
    label: "Excited",
    meaning: "I'm genuinely thrilled",
    indicator: "/ex",
    color: "#E6C200",
    icon: '<path d="M8 1.5l1.9 4 4.4.5-3.3 3 .9 4.4L8 11.2l-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill="currentColor"/>',
  },
  {
    id: "genuine",
    label: "Genuine",
    meaning: "Sincere, no hidden meaning",
    indicator: "/gen",
    color: "#009E73",
    icon: '<path d="M8 14S2 10.2 2 6.2A3 3 0 0 1 8 5a3 3 0 0 1 6 1.2C14 10.2 8 14 8 14z" fill="currentColor"/>',
  },
] as const;

export const TONE_IDS = TONES.map((t) => t.id) as ToneId[];
export const TONE_BY_ID: Record<ToneId, ToneDef> = Object.fromEntries(
  TONES.map((t) => [t.id, t]),
) as Record<ToneId, ToneDef>;

export function isToneId(v: unknown): v is ToneId {
  return typeof v === "string" && (TONE_IDS as string[]).includes(v);
}

/** Max length of the optional free-text note a sender can add to a tag. */
export const TONE_NOTE_MAX = 60;
export const MESSAGE_MAX = 2000;

const CURT_WORDS = new Set([
  "k", "kk", "ok", "okay", "fine", "sure", "whatever", "nvm", "cool", "great",
  "wow", "noted", "right", "yeah", "yep", "nope", "no", "lol", "hmm", "mhm",
  "really", "seriously", "thanks", "thx", "nice", "good", "alright", "done",
  "if you say so", "where are you", "call me", "we need to talk", "what",
  "why", "you sure", "as usual", "of course", "sure thing", "whatever you want",
]);

/**
 * Heuristic: would this message plausibly be read as curt or ambiguous without a tag?
 * Deliberately simple and transparent. It only suggests adding a tag; it never
 * decides what the sender feels.
 */
export function mightReadAsCurt(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return false;
  const bare = t.replace(/[.!?…]+$/g, "").replace(/\s+/g, " ").trim();
  if (CURT_WORDS.has(bare)) return true;
  // A single word ending in a full stop ("Fine." "Sure.") often reads as cold.
  if (/^[a-z']{1,12}\.$/.test(t)) return true;
  // Repeated question / exclamation marks can read as pressure.
  if (bare.split(" ").length <= 4 && /[?!]{3,}$/.test(t)) return true;
  return false;
}

/** Plain-text fallback so a tagged message survives copy/paste into any app. */
export function toPlainText(text: string, tone: ToneId | null, note?: string | null): string {
  if (!tone) return text;
  const def = TONE_BY_ID[tone];
  return `${text} ${def.indicator}${note ? ` (${note})` : ""}`;
}
