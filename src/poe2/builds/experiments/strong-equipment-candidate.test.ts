import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const candidate = JSON.parse(readFileSync(new URL("./spark-sorceress-strong-equipment-candidate.json", import.meta.url), "utf8"));
const source = JSON.parse(readFileSync(new URL("./spark-sorceress-ring-sustain-experiment.json", import.meta.url), "utf8"));

describe("Spark strong equipment candidate provenance", () => {
  it("binds both profiles to the exact measured comparison checkpoints", () => {
    for (const profile of candidate.profiles) {
      const checkpoint = source.comparison.checkpoints.find((entry: { id: string }) => entry.id === profile.checkpoint);
      expect(checkpoint.after.codeSha256).toBe(profile.sourceCodeSha256);
      expect(checkpoint.after.inputSha256).toBe(profile.sourceInputSha256);
      expect(profile.measurements).toEqual(Object.fromEntries(Object.keys(profile.measurements).map((key) => [key, checkpoint.after.measurements[key]])));
      expect(profile.measurements.fireResist).toBe(75);
      expect(profile.measurements.coldResist).toBe(75);
      expect(profile.measurements.lightningResist).toBe(75);
      expect(profile.measurements.manaRegen).toBeGreaterThan(profile.measurements.manaSpendRate);
    }
  });

  it("keeps the measured support setup and labels unsupported claims unknown", () => {
    expect(candidate.skillSetup.supports).toEqual(["Rapid Casting I", "Controlled Destruction"]);
    expect(candidate.limitations.join(" ")).toMatch(/availability.*unknown/i);
  });
});
