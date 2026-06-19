import type { Message } from "./api";

export function buildOptimisticMessage(text: string, id: string): Message {
  return {
    id: `optimistic-${id}`,
    direction: "out",
    body: text,
    status: "sent",
    createdAt: new Date().toISOString(),
  };
}
