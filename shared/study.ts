import type { ToneId } from "./tones";

/**
 * Tone-reading study.
 *
 * Each participant reads 16 short, ambiguous messages and picks how they think the
 * sender meant each one, then rates their confidence (1-5).
 *
 * Every message is shown in one of four display conditions:
 *   none   - plain message, no tone information
 *   color  - coloured accent only (a colour legend is shown)
 *   label  - text label + icon, no colour
 *   both   - colour + label + icon (the ToneSync design)
 *
 * Conditions are counterbalanced with a Latin square: participant k sees item i in
 * condition (i + k) mod 4, so across every 4 participants each item appears in every
 * condition once and each participant sees 4 items per condition.
 */

export type StudyCondition = "none" | "color" | "label" | "both";
export const STUDY_CONDITIONS: StudyCondition[] = ["none", "color", "label", "both"];

export interface StudyItem {
  id: string;
  /** One line of context so the message isn't completely out of the blue. */
  context: string;
  text: string;
  intended: ToneId;
}

export const STUDY_ITEMS: StudyItem[] = [
  { id: "s01", context: "Your friend, after you said you'd be 20 minutes late", text: "Fine.", intended: "annoyed" },
  { id: "s02", context: "Your friend, after you sent a meme", text: "Fine.", intended: "joking" },
  { id: "s03", context: "Your partner, late at night", text: "Where are you?", intended: "worried" },
  { id: "s04", context: "Your flatmate, before dinner", text: "Where are you?", intended: "checking" },
  { id: "s05", context: "A coworker, after you shared your plan", text: "That's just great.", intended: "sarcastic" },
  { id: "s06", context: "A coworker, after you got promoted", text: "That's just great.", intended: "genuine" },
  { id: "s07", context: "Your sibling, about weekend plans", text: "Sure, whatever you want.", intended: "sarcastic" },
  { id: "s08", context: "Your friend, about where to eat", text: "Sure, whatever you want.", intended: "genuine" },
  { id: "s09", context: "Your manager, on a Friday afternoon", text: "We need to talk.", intended: "serious" },
  { id: "s10", context: "Your best friend, after a long week", text: "We need to talk.", intended: "excited" },
  { id: "s11", context: "A friend, after you cancelled plans again", text: "Wow. Okay.", intended: "annoyed" },
  { id: "s12", context: "A friend, after you shared big news", text: "Wow. Okay.", intended: "excited" },
  { id: "s13", context: "Your teammate, after you missed a deadline", text: "Nice one 👍", intended: "sarcastic" },
  { id: "s14", context: "Your teammate, after your demo", text: "Nice one 👍", intended: "genuine" },
  { id: "s15", context: "Your parent, after not hearing from you all day", text: "Call me when you can.", intended: "worried" },
  { id: "s16", context: "Your friend, after you sent a terrible pun", text: "I'm never speaking to you again.", intended: "joking" },
];

export function conditionFor(itemIndex: number, participantIndex: number): StudyCondition {
  return STUDY_CONDITIONS[(itemIndex + participantIndex) % STUDY_CONDITIONS.length];
}
