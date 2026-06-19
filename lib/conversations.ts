import type { Conversation } from "./api";

export function filterConversations(items: Conversation[], query: string): Conversation[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (c) => c.contactName.toLowerCase().includes(q) || c.contactPhone.toLowerCase().includes(q),
  );
}

export function sortConversations(items: Conversation[]): Conversation[] {
  return [...items].sort(
    (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
  );
}
