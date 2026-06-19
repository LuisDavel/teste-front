import { describe, expect, it } from "vitest";
import { buildOptimisticMessage } from "./optimistic";

describe("buildOptimisticMessage", () => {
  it("cria mensagem out com status sent e id prefixado", () => {
    const msg = buildOptimisticMessage("oi", "abc");
    expect(msg.direction).toBe("out");
    expect(msg.status).toBe("sent");
    expect(msg.body).toBe("oi");
    expect(msg.id).toContain("optimistic-");
    expect(() => new Date(msg.createdAt).toISOString()).not.toThrow();
  });
});
