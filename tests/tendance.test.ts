import { describe, expect, it } from "vitest";
import { analyserTendance, codeBulletin, departementDepuisCp } from "@/lib/tendance";

describe("analyserTendance", () => {
  const serie = (debut: number, pas: number, n = 30) => Array.from({ length: n }, (_, i) => debut + pas * i);
  it("hausse : conseille de faire le plein", () => {
    const a = analyserTendance(serie(1.8, 0.004))!;
    expect(a.direction).toBe("hausse");
    expect(a.variation7j).toBeCloseTo(0.028);
    expect(a.conseil).toMatch(/moment de faire le plein/);
  });
  it("baisse", () => expect(analyserTendance(serie(2, -0.005))!.direction).toBe("baisse"));
  it("stable", () => expect(analyserTendance(serie(1.9, 0.001))!.direction).toBe("stable"));
  it("ignore les jours manquants, et refuse une série trop courte", () => {
    expect(analyserTendance([1.9, null, 1.9])).toBeNull();
    const avecTrous = [...serie(1.8, 0.004, 10), null, ...serie(1.84, 0.004, 5)];
    expect(analyserTendance(avecTrous)!.direction).toBe("hausse");
  });
});

describe("outils", () => {
  it("département depuis le code postal", () => {
    expect(departementDepuisCp("69001")).toBe("69");
    expect(departementDepuisCp("97411")).toBe("974");
    expect(departementDepuisCp("abc")).toBeNull();
  });
  it("correspondance avec le bulletin européen", () => {
    expect(codeBulletin("e10")).toBe("sp95");
    expect(codeBulletin("e85")).toBeNull();
  });
});
