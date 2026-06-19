import ky from "ky";

export const api = ky.create({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  timeout: 20_000,
});

export interface Conversation {
  id: string;
  contactName: string;
  contactPhone: string;
  avatarColor: string;
  unread: number;
  lastMessage: string;
  lastMessageAt: string;
}

export interface Message {
  id: string;
  direction: "in" | "out";
  body: string;
  status: "sent" | "delivered" | "read";
  createdAt: string;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
}

export interface AiSuggestion {
  suggestion: string;
  source: "openai" | "mock" | "mock-fallback";
}

export async function getMe(): Promise<Agent> {
  return api.get("me").json<Agent>();
}

export async function getConversations(): Promise<Conversation[]> {
  return api.get("conversations").json<Conversation[]>();
}

export async function getMessages(conversationId: string): Promise<Message[]> {
  return api.get(`conversations/${conversationId}/messages`).json<Message[]>();
}

export async function sendMessage(conversationId: string, text: string): Promise<Message> {
  return api.post(`conversations/${conversationId}/messages`, { json: { text } }).json<Message>();
}

export async function suggestReply(conversationId: string): Promise<AiSuggestion> {
  return api.post("ai/suggest", { json: { conversationId } }).json<AiSuggestion>();
}
