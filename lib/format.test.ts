import { describe, expect, it } from "vitest";
import { formatTime, formatDayLabel } from "./format";

describe("formatTime", () => {
  it("formata hora em HH:mm", () => {
    expect(formatTime("2026-06-18T09:05:00.000Z")).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe("formatDayLabel", () => {
  const now = new Date("2026-06-18T12:00:00.000Z");
  it("retorna Hoje para o mesmo dia", () => {
    expect(formatDayLabel("2026-06-18T08:00:00.000Z", now)).toBe("Hoje");
  });
  it("retorna Ontem para o dia anterior", () => {
    expect(formatDayLabel("2026-06-17T08:00:00.000Z", now)).toBe("Ontem");
  });
  it("retorna data dd/MM/yyyy para dias mais antigos", () => {
    expect(formatDayLabel("2026-06-10T08:00:00.000Z", now)).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });
});
