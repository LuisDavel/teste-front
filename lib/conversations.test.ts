import { describe, expect, it } from "vitest";
import { filterConversations, sortConversations } from "./conversations";
import type { Conversation } from "./api";

const base: Conversation = {
  id: "1", contactName: "Ana Souza", contactPhone: "+5511999990001",
  avatarColor: "#abc", unread: 0, lastMessage: "oi", lastMessageAt: "2026-06-18T10:00:00.000Z",
};
const make = (over: Partial<Conversation>): Conversation => ({ ...base, ...over });

describe("filterConversations", () => {
  const items = [make({ id: "1", contactName: "Ana" }), make({ id: "2", contactName: "Bruno", contactPhone: "+551188" })];
  it("retorna tudo quando query vazia", () => {
    expect(filterConversations(items, "  ")).toHaveLength(2);
  });
  it("filtra por nome case-insensitive", () => {
    expect(filterConversations(items, "ana").map((c) => c.id)).toEqual(["1"]);
  });
  it("filtra por telefone", () => {
    expect(filterConversations(items, "88").map((c) => c.id)).toEqual(["2"]);
  });
});

describe("sortConversations", () => {
  it("ordena desc por lastMessageAt", () => {
    const items = [make({ id: "old", lastMessageAt: "2026-06-18T08:00:00.000Z" }), make({ id: "new", lastMessageAt: "2026-06-18T11:00:00.000Z" })];
    expect(sortConversations(items).map((c) => c.id)).toEqual(["new", "old"]);
  });
});
