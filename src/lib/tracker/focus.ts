export type FocusBand = "deep" | "steady" | "drift";

export function focusScore(input: {
  typedRecently: boolean;
  idleSec: number;
  recentSwitches: number;
}): number {
  let score = 72;
  if (input.typedRecently) score += 18;
  if (input.idleSec >= 90) score -= 45;
  else if (input.idleSec >= 30) score -= 20;
  score -= Math.min(3, input.recentSwitches) * 12;
  return Math.min(100, Math.max(0, score));
}

export function focusBand(score: number): FocusBand {
  if (score >= 70) return "deep";
  if (score >= 40) return "steady";
  return "drift";
}

export function focusLabel(band: FocusBand): string {
  if (band === "deep") return "Deep focus";
  if (band === "steady") return "Steady";
  return "Drifting";
}
