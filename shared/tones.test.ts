import { describe, expect, it } from "vitest";
import { TONES, TONE_IDS, isToneId, mightReadAsCurt, toPlainText } from "./tones";
import { STUDY_CONDITIONS, STUDY_ITEMS, conditionFor } from "./study";

describe("tone vocabulary", () => {
  it("has 8 unique tones with label, colour and indicator", () => {
    expect(TONES).toHaveLength(8);
    expect(new Set(TONE_IDS).size).toBe(8);
    for (const t of TONES) {
      expect(t.label).toBeTruthy();
      expect(t.color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(t.indicator).toMatch(/^\/[a-z]+$/);
    }
  });

  it("validates ids", () => {
    expect(isToneId("joking")).toBe(true);
    expect(isToneId("angry")).toBe(false);
    expect(isToneId(null)).toBe(false);
  });

  it("renders a plain-text fallback", () => {
    expect(toPlainText("Fine.", "joking")).toBe("Fine. /j");
    expect(toPlainText("Fine.", "annoyed", "not angry")).toBe("Fine. /ann (not angry)");
    expect(toPlainText("Fine.", null)).toBe("Fine.");
  });
});

describe("curt-message nudge", () => {
  it.each(["Fine.", "k", "OK", "sure", "Whatever", "where are you?", "Noted.", "why???"])("flags %s", (s) => {
    expect(mightReadAsCurt(s)).toBe(true);
  });
  it.each(["", "I'll be there in ten minutes, saving you a seat", "Sounds good, see you at 7", "Haha ok, I saved you a seat"])(
    "does not flag %s",
    (s) => {
      expect(mightReadAsCurt(s)).toBe(false);
    },
  );
});

describe("study counterbalancing", () => {
  it("gives each participant 4 items per condition", () => {
    for (let p = 0; p < 4; p++) {
      const counts: Record<string, number> = {};
      STUDY_ITEMS.forEach((_, i) => (counts[conditionFor(i, p)] = (counts[conditionFor(i, p)] ?? 0) + 1));
      for (const c of STUDY_CONDITIONS) expect(counts[c]).toBe(STUDY_ITEMS.length / 4);
    }
  });
  it("shows every item in every condition across 4 participants", () => {
    STUDY_ITEMS.forEach((_, i) => {
      const seen = new Set([0, 1, 2, 3].map((p) => conditionFor(i, p)));
      expect(seen.size).toBe(4);
    });
  });
  it("only uses valid tones", () => {
    for (const it of STUDY_ITEMS) expect(isToneId(it.intended)).toBe(true);
  });
});
