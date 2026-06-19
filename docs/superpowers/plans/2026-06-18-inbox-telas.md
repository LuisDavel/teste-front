# Inbox de Atendimento — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir as telas do inbox WhatsApp (lista de conversas, chat, envio otimista, sugestão IA) consumindo a API hospedada.

**Architecture:** App Router two-pane com rota `/conversations/[id]`. Server Components fazem prefetch (`dehydrate` + `HydrationBoundary`); ilhas Client usam TanStack Query com polling e `useOptimistic`. Lógica de dados isolada em hooks custom; UI em componentes pequenos (presentational vs container) com shadcn/ui (Base UI).

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind v4, shadcn/ui (Base UI + cva), TanStack Query v5, ky, Vitest (lógica pura).

## Global Constraints

- Next.js App Router + TypeScript estrito (`strict: true` já no tsconfig).
- HTTP só via `lib/api.ts` (ky, `baseUrl`, paths sem barra inicial). Não recriar cliente.
- Tipos da API são os de `lib/api.ts`: `Conversation`, `Message` (`direction: "in"|"out"`, `body`, `status: "sent"|"delivered"|"read"`, `createdAt`), `Agent`, `AiSuggestion`. Não inventar campos.
- Polling: lista `8s`, mensagens da conversa ativa `4s`.
- Server Components por padrão; `"use client"` só em interatividade.
- `npm run typecheck` e `npm run build` devem ficar verdes ao fim de cada task.
- Commits sem trailer `Co-Authored-By` (preferência do usuário).
- Aliases: `@/*` → raiz. `cn` em `@/lib/utils`. UI em `@/components/ui`.

---

## File Structure

```
lib/
  api.ts              (existe) cliente ky + tipos + funções
  utils.ts            (existe) cn()
  query-keys.ts       NOVO  chaves centralizadas
  get-query-client.ts NOVO  QueryClient request-scoped (server) + singleton (browser)
  format.ts           NOVO  formatTime / formatDayLabel
  conversations.ts    NOVO  filterConversations / sortConversations
  optimistic.ts       NOVO  buildOptimisticMessage
hooks/
  use-me.ts use-conversations.ts use-messages.ts
  use-send-message.ts use-suggest-reply.ts
app/
  providers.tsx       (modificar) usar get-query-client
  page.tsx            (remover) conflita com (inbox)/page.tsx
  connection-check.tsx(remover)
  (inbox)/
    layout.tsx        Server. Two-pane + prefetch conversations + Hydration.
    page.tsx          Server. Placeholder "selecione conversa".
    conversations/[id]/
      page.tsx        Server. Prefetch messages + Hydration.
      loading.tsx     Skeleton chat.
      error.tsx       Client. Erro + retry.
components/
  ui/                 shadcn: button(existe), input, avatar, badge, scroll-area, skeleton, tooltip, textarea, sonner
  inbox/
    conversation-list-panel.tsx  conversation-list-item.tsx
    conversation-search.tsx      empty-list.tsx
  chat/
    chat-panel.tsx chat-header.tsx message-list.tsx
    message-bubble.tsx message-composer.tsx suggest-button.tsx
```

---

## Task 1: Setup de testes (Vitest) + utilitários puros testados

**Files:**
- Modify: `package.json` (devDeps + script `test`)
- Create: `vitest.config.ts`
- Create: `lib/format.ts`, `lib/format.test.ts`
- Create: `lib/conversations.ts`, `lib/conversations.test.ts`

**Interfaces:**
- Produces:
  - `formatTime(iso: string): string` — hora `HH:mm`.
  - `formatDayLabel(iso: string, now?: Date): string` — `"Hoje" | "Ontem" | "dd/MM/yyyy"`.
  - `filterConversations(items: Conversation[], query: string): Conversation[]` — filtra por `contactName`/`contactPhone`, case-insensitive, trim.
  - `sortConversations(items: Conversation[]): Conversation[]` — desc por `lastMessageAt`.

- [ ] **Step 1: Instalar Vitest**

Run:
```bash
npm i -D vitest@^2.1.0 @vitest/coverage-v8@^2.1.0
```
Expected: pacotes adicionados sem erro.

- [ ] **Step 2: Adicionar script de teste**

Em `package.json`, dentro de `"scripts"`, adicionar:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Criar `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
```

- [ ] **Step 4: Escrever testes que falham — `lib/format.test.ts`**

```ts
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
```

- [ ] **Step 5: Escrever testes que falham — `lib/conversations.test.ts`**

```ts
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
```

- [ ] **Step 6: Rodar testes — devem FALHAR**

Run: `npm test`
Expected: FAIL (módulos `./format` e `./conversations` não existem).

- [ ] **Step 7: Implementar `lib/format.ts`**

```ts
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function formatDayLabel(iso: string, now: Date = new Date()): string {
  const target = new Date(iso);
  const diffDays = Math.round((startOfDay(now) - startOfDay(target)) / 86_400_000);
  if (diffDays <= 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  return date.format(target);
}
```

- [ ] **Step 8: Implementar `lib/conversations.ts`**

```ts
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
```

- [ ] **Step 9: Rodar testes — devem PASSAR**

Run: `npm test`
Expected: PASS (todos).

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json vitest.config.ts lib/format.ts lib/format.test.ts lib/conversations.ts lib/conversations.test.ts
git commit -m "test: setup vitest + utilitários de formato e filtro de conversas"
```

---

## Task 2: QueryClient request-scoped + query keys + providers

**Files:**
- Create: `lib/query-keys.ts`
- Create: `lib/get-query-client.ts`
- Modify: `app/providers.tsx`

**Interfaces:**
- Consumes: tipos de `lib/api.ts`.
- Produces:
  - `queryKeys.me: readonly ["me"]`
  - `queryKeys.conversations: readonly ["conversations"]`
  - `queryKeys.messages(id: string): readonly ["conversations", string, "messages"]`
  - `getQueryClient(): QueryClient` — no server cria um por request (`cache()`), no browser retorna singleton.

- [ ] **Step 1: Criar `lib/query-keys.ts`**

```ts
export const queryKeys = {
  me: ["me"] as const,
  conversations: ["conversations"] as const,
  messages: (id: string) => ["conversations", id, "messages"] as const,
};
```

- [ ] **Step 2: Criar `lib/get-query-client.ts`**

```ts
import { QueryClient, defaultShouldDehydrateQuery, isServer } from "@tanstack/react-query";
import { cache } from "react";

function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 5_000, refetchOnWindowFocus: false },
      dehydrate: {
        shouldDehydrateQuery: (q) =>
          defaultShouldDehydrateQuery(q) || q.state.status === "pending",
      },
    },
  });
}

const getServerQueryClient = cache(makeQueryClient);
let browserQueryClient: QueryClient | undefined;

export function getQueryClient(): QueryClient {
  if (isServer) return getServerQueryClient();
  return (browserQueryClient ??= makeQueryClient());
}
```

- [ ] **Step 3: Refatorar `app/providers.tsx`**

```tsx
"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/get-query-client";

export function Providers({ children }: { children: React.ReactNode }) {
  const client = getQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
```

- [ ] **Step 4: Verificar typecheck**

Run: `npm run typecheck`
Expected: sem erros.

- [ ] **Step 5: Commit**

```bash
git add lib/query-keys.ts lib/get-query-client.ts app/providers.tsx
git commit -m "feat: query keys centralizadas e QueryClient request-scoped p/ hydration"
```

---

## Task 3: Hooks de leitura (me, conversations, messages)

**Files:**
- Create: `hooks/use-me.ts`, `hooks/use-conversations.ts`, `hooks/use-messages.ts`

**Interfaces:**
- Consumes: `getMe`, `getConversations`, `getMessages` de `@/lib/api`; `queryKeys`; `sortConversations`.
- Produces:
  - `useMe(): UseQueryResult<Agent>`
  - `useConversations(): UseQueryResult<Conversation[]>` (já ordenado, polling 8s)
  - `useMessages(id: string): UseQueryResult<Message[]>` (polling 4s, `enabled` quando `id` presente)

- [ ] **Step 1: Criar `hooks/use-me.ts`**

```ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function useMe() {
  return useQuery({ queryKey: queryKeys.me, queryFn: getMe });
}
```

- [ ] **Step 2: Criar `hooks/use-conversations.ts`**

```ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { getConversations } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { sortConversations } from "@/lib/conversations";

export function useConversations() {
  return useQuery({
    queryKey: queryKeys.conversations,
    queryFn: getConversations,
    refetchInterval: 8_000,
    select: sortConversations,
  });
}
```

- [ ] **Step 3: Criar `hooks/use-messages.ts`**

```ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { getMessages } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function useMessages(id: string) {
  return useQuery({
    queryKey: queryKeys.messages(id),
    queryFn: () => getMessages(id),
    enabled: Boolean(id),
    refetchInterval: 4_000,
  });
}
```

- [ ] **Step 4: Verificar typecheck**

Run: `npm run typecheck`
Expected: sem erros.

- [ ] **Step 5: Commit**

```bash
git add hooks/use-me.ts hooks/use-conversations.ts hooks/use-messages.ts
git commit -m "feat: hooks de leitura (me, conversations, messages) com polling"
```

---

## Task 4: Primitivos shadcn/ui necessários

**Files:**
- Create (via CLI): `components/ui/input.tsx`, `avatar.tsx`, `badge.tsx`, `scroll-area.tsx`, `skeleton.tsx`, `tooltip.tsx`, `textarea.tsx`, `sonner.tsx`
- Modify: `app/layout.tsx` (montar `<Toaster/>`)

**Interfaces:**
- Produces: componentes UI exportados de `@/components/ui/*` e `Toaster` (sonner) no root.

- [ ] **Step 1: Adicionar primitivos**

Run:
```bash
npx shadcn@latest add input avatar badge scroll-area skeleton tooltip textarea sonner
```
Expected: arquivos criados em `components/ui/`. Se algum nome divergir no registry, usar o equivalente disponível.

- [ ] **Step 2: Montar `<Toaster/>` no root — `app/layout.tsx`**

Adicionar import e o componente dentro de `<body>`, após `<Providers>`:
```tsx
import { Toaster } from "@/components/ui/sonner";
// ...
<body>
  <Providers>{children}</Providers>
  <Toaster />
</body>
```

- [ ] **Step 3: Verificar build**

Run: `npm run build`
Expected: compila sem erros.

- [ ] **Step 4: Commit**

```bash
git add components/ui app/layout.tsx package.json package-lock.json
git commit -m "feat: adiciona primitivos shadcn (input, avatar, badge, scroll-area, skeleton, tooltip, textarea, sonner)"
```

---

## Task 5: Casca two-pane + rota raiz do inbox

**Files:**
- Delete: `app/page.tsx`, `app/connection-check.tsx`
- Create: `app/(inbox)/layout.tsx`, `app/(inbox)/page.tsx`
- Create: `components/inbox/conversation-list-panel.tsx` (stub que vira completo na Task 6)

**Interfaces:**
- Consumes: `getQueryClient`, `queryKeys`, `getConversations`.
- Produces: layout com prefetch de `conversations` + `HydrationBoundary`; slot esquerdo `<ConversationListPanel/>`, slot direito = `children`.

- [ ] **Step 1: Remover landing antiga**

Run:
```bash
git rm app/page.tsx app/connection-check.tsx
```

- [ ] **Step 2: Criar stub `components/inbox/conversation-list-panel.tsx`**

```tsx
"use client";

export function ConversationListPanel() {
  return <aside className="flex h-full flex-col border-r" aria-label="Lista de conversas" />;
}
```

- [ ] **Step 3: Criar `app/(inbox)/layout.tsx`**

```tsx
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getConversations } from "@/lib/api";
import { getQueryClient } from "@/lib/get-query-client";
import { queryKeys } from "@/lib/query-keys";
import { ConversationListPanel } from "@/components/inbox/conversation-list-panel";

export default async function InboxLayout({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.conversations,
    queryFn: getConversations,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div className="grid h-dvh grid-cols-1 md:grid-cols-[20rem_1fr]">
        <ConversationListPanel />
        <section className="hidden h-full min-w-0 md:block">{children}</section>
      </div>
    </HydrationBoundary>
  );
}
```

Nota: o `children` (chat) fica escondido no mobile aqui; a Task 9 adiciona a variação mobile (lista some quando há conversa aberta).

- [ ] **Step 4: Criar `app/(inbox)/page.tsx`**

```tsx
export default function InboxHome() {
  return (
    <div className="flex h-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
      Selecione uma conversa para começar a atender.
    </div>
  );
}
```

- [ ] **Step 5: Verificar build e abrir**

Run: `npm run build`
Expected: compila. Rota `/` renderiza casca two-pane com placeholder à direita.

- [ ] **Step 6: Commit**

```bash
git add app components/inbox/conversation-list-panel.tsx
git commit -m "feat: casca two-pane do inbox com prefetch + hydration das conversas"
```

---

## Task 6: Lista de conversas (busca, item, estados)

**Files:**
- Create: `components/inbox/conversation-search.tsx`, `conversation-list-item.tsx`, `empty-list.tsx`
- Modify: `components/inbox/conversation-list-panel.tsx`

**Interfaces:**
- Consumes: `useConversations`, `filterConversations`, `formatTime`, `useParams` (`next/navigation`), `Avatar`, `Badge`, `Input`, `Skeleton`, `ScrollArea`.
- Produces: painel completo com busca client-side, item linkando `/conversations/:id`, estados loading/erro/vazio.

- [ ] **Step 1: `components/inbox/empty-list.tsx`**

```tsx
export function EmptyList({ filtered }: { filtered: boolean }) {
  return (
    <div className="p-6 text-center text-sm text-muted-foreground">
      {filtered ? "Nenhuma conversa encontrada." : "Nenhuma conversa por aqui ainda."}
    </div>
  );
}
```

- [ ] **Step 2: `components/inbox/conversation-search.tsx`**

```tsx
"use client";

import { Input } from "@/components/ui/input";

export function ConversationSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="p-3">
      <label htmlFor="conversation-search" className="sr-only">
        Buscar conversas
      </label>
      <Input
        id="conversation-search"
        type="search"
        placeholder="Buscar por nome ou telefone"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
```

- [ ] **Step 3: `components/inbox/conversation-list-item.tsx`**

```tsx
import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import type { Conversation } from "@/lib/api";

function initials(name: string): string {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export function ConversationListItem({ conversation, active }: { conversation: Conversation; active: boolean }) {
  return (
    <li>
      <Link
        href={`/conversations/${conversation.id}`}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted",
          active && "bg-muted",
        )}
      >
        <Avatar className="size-10 shrink-0" style={{ backgroundColor: conversation.avatarColor }}>
          <AvatarFallback style={{ backgroundColor: conversation.avatarColor }} className="text-white">
            {initials(conversation.contactName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-medium">{conversation.contactName}</span>
            <time dateTime={conversation.lastMessageAt} className="shrink-0 text-xs text-muted-foreground">
              {formatTime(conversation.lastMessageAt)}
            </time>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs text-muted-foreground">{conversation.lastMessage}</span>
            {conversation.unread > 0 && (
              <Badge className="shrink-0" aria-label={`${conversation.unread} não lidas`}>
                {conversation.unread}
              </Badge>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}
```

- [ ] **Step 4: Reescrever `components/inbox/conversation-list-panel.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useConversations } from "@/hooks/use-conversations";
import { filterConversations } from "@/lib/conversations";
import { ConversationSearch } from "./conversation-search";
import { ConversationListItem } from "./conversation-list-item";
import { EmptyList } from "./empty-list";

export function ConversationListPanel() {
  const [query, setQuery] = useState("");
  const params = useParams<{ id?: string }>();
  const activeId = params?.id;
  const { data, isPending, isError, refetch } = useConversations();

  const items = data ? filterConversations(data, query) : [];

  return (
    <aside className="flex h-full flex-col border-r" aria-label="Lista de conversas">
      <header className="border-b">
        <h1 className="px-3 pt-3 text-base font-semibold">Conversas</h1>
        <ConversationSearch value={query} onChange={setQuery} />
      </header>

      <ScrollArea className="flex-1">
        {isPending && (
          <div className="space-y-3 p-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {isError && (
          <div className="space-y-2 p-6 text-center text-sm text-destructive">
            <p>Não foi possível carregar as conversas.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}

        {data && items.length === 0 && <EmptyList filtered={query.trim().length > 0} />}

        {data && items.length > 0 && (
          <ul role="list">
            {items.map((c) => (
              <ConversationListItem key={c.id} conversation={c} active={c.id === activeId} />
            ))}
          </ul>
        )}
      </ScrollArea>
    </aside>
  );
}
```

- [ ] **Step 5: Verificar build**

Run: `npm run build`
Expected: compila. Lista popula via dados hidratados (sem flash); busca filtra ao digitar.

- [ ] **Step 6: Commit**

```bash
git add components/inbox
git commit -m "feat: lista de conversas com busca, badge não-lidas e estados"
```

---

## Task 7: Builder otimista + hook de envio

**Files:**
- Create: `lib/optimistic.ts`, `lib/optimistic.test.ts`
- Create: `hooks/use-send-message.ts`

**Interfaces:**
- Consumes: `sendMessage` de `@/lib/api`; `queryKeys`; tipos `Message`.
- Produces:
  - `buildOptimisticMessage(text: string, id: string): Message` — `direction: "out"`, `status: "sent"`, `id` único (prefixo `optimistic-`), `createdAt` ISO.
  - `useSendMessage(conversationId: string)` — mutation que insere otimista em `messages(id)`, reverte no erro (toast), invalida `messages(id)` + `conversations` no fim.

- [ ] **Step 1: Teste que falha — `lib/optimistic.test.ts`**

```ts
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
```

- [ ] **Step 2: Rodar — FALHA**

Run: `npm test`
Expected: FAIL (`./optimistic` não existe).

- [ ] **Step 3: Implementar `lib/optimistic.ts`**

```ts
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
```

- [ ] **Step 4: Rodar — PASSA**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Implementar `hooks/use-send-message.ts`**

```ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sendMessage, type Message } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { buildOptimisticMessage } from "@/lib/optimistic";

export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();
  const key = queryKeys.messages(conversationId);

  return useMutation({
    mutationFn: (text: string) => sendMessage(conversationId, text),
    onMutate: async (text) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Message[]>(key);
      const optimistic = buildOptimisticMessage(text, `${previous?.length ?? 0}-${text.length}`);
      queryClient.setQueryData<Message[]>(key, (old = []) => [...old, optimistic]);
      return { previous };
    },
    onError: (_err, _text, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error("Não foi possível enviar a mensagem.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}
```

Nota: usamos a cache do React Query como fonte do otimista (não `useOptimistic`), porque a mensagem precisa sobreviver ao polling e à reconciliação por chave — `onMutate`/rollback é o padrão idiomático aqui e cumpre o requisito de "aparecer antes da confirmação".

- [ ] **Step 6: Verificar typecheck + testes**

Run: `npm run typecheck && npm test`
Expected: sem erros; testes PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/optimistic.ts lib/optimistic.test.ts hooks/use-send-message.ts
git commit -m "feat: envio de mensagem com update otimista e rollback"
```

---

## Task 8: Hook de sugestão IA

**Files:**
- Create: `hooks/use-suggest-reply.ts`

**Interfaces:**
- Consumes: `suggestReply` de `@/lib/api`.
- Produces: `useSuggestReply(conversationId: string)` — mutation que retorna `AiSuggestion`; erro mostra toast.

- [ ] **Step 1: Criar `hooks/use-suggest-reply.ts`**

```ts
"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { suggestReply } from "@/lib/api";

export function useSuggestReply(conversationId: string) {
  return useMutation({
    mutationFn: () => suggestReply(conversationId),
    onError: () => toast.error("Não foi possível gerar a sugestão."),
  });
}
```

- [ ] **Step 2: Verificar typecheck**

Run: `npm run typecheck`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add hooks/use-suggest-reply.ts
git commit -m "feat: hook de sugestão de resposta por IA"
```

---

## Task 9: Tela de chat (header, mensagens, bolha)

**Files:**
- Create: `components/chat/message-bubble.tsx`, `message-list.tsx`, `chat-header.tsx`, `chat-panel.tsx`
- Create: `app/(inbox)/conversations/[id]/page.tsx`, `loading.tsx`, `error.tsx`

**Interfaces:**
- Consumes: `useMessages`, `useConversations` (achar contato), `formatTime`, `formatDayLabel`, `getQueryClient`, `getMessages`, `getConversations`.
- Produces: rota `/conversations/[id]` renderizando `<ChatPanel id={id}/>`; bolhas in/out agrupadas por dia; auto-scroll ao fim.

- [ ] **Step 1: `components/chat/message-bubble.tsx`**

```tsx
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import type { Message } from "@/lib/api";

export function MessageBubble({ message }: { message: Message }) {
  const out = message.direction === "out";
  return (
    <div className={cn("flex", out ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[75%] rounded-lg px-3 py-2 text-sm",
          out ? "bg-primary text-primary-foreground" : "bg-muted",
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <time dateTime={message.createdAt} className="mt-1 block text-right text-[10px] opacity-70">
          {formatTime(message.createdAt)}
        </time>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: `components/chat/message-list.tsx`**

```tsx
"use client";

import { useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDayLabel } from "@/lib/format";
import { MessageBubble } from "./message-bubble";
import type { Message } from "@/lib/api";

function groupByDay(messages: Message[]): { day: string; items: Message[] }[] {
  const groups: { day: string; items: Message[] }[] = [];
  for (const m of messages) {
    const day = formatDayLabel(m.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(m);
    else groups.push({ day, items: [m] });
  }
  return groups;
}

export function MessageList({ messages }: { messages: Message[] }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Nenhuma mensagem ainda. Diga olá!
      </div>
    );
  }

  return (
    <ScrollArea className="flex-1">
      <div className="flex flex-col gap-2 p-4">
        {groupByDay(messages).map((group) => (
          <section key={group.day} className="flex flex-col gap-2">
            <div className="sticky top-0 self-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {group.day}
            </div>
            {group.items.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
          </section>
        ))}
        <div ref={endRef} />
      </div>
    </ScrollArea>
  );
}
```

- [ ] **Step 3: `components/chat/chat-header.tsx`**

```tsx
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export function ChatHeader({ name, phone, color }: { name: string; phone: string; color: string }) {
  return (
    <header className="flex items-center gap-3 border-b px-4 py-3">
      <Button asChild variant="ghost" size="icon" className="md:hidden" aria-label="Voltar">
        <Link href="/">
          <ArrowLeft />
        </Link>
      </Button>
      <Avatar className="size-9" style={{ backgroundColor: color }}>
        <AvatarFallback style={{ backgroundColor: color }} className="text-white">
          {name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{phone}</p>
      </div>
    </header>
  );
}
```

- [ ] **Step 4: `components/chat/chat-panel.tsx`** (composer entra na Task 10; aqui placeholder)

```tsx
"use client";

import { useConversations } from "@/hooks/use-conversations";
import { useMessages } from "@/hooks/use-messages";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChatHeader } from "./chat-header";
import { MessageList } from "./message-list";

export function ChatPanel({ id }: { id: string }) {
  const conversations = useConversations();
  const contact = conversations.data?.find((c) => c.id === id);
  const { data, isPending, isError, refetch } = useMessages(id);

  return (
    <div className="flex h-full flex-col">
      <ChatHeader
        name={contact?.contactName ?? "Conversa"}
        phone={contact?.contactPhone ?? ""}
        color={contact?.avatarColor ?? "#888"}
      />

      {isPending && (
        <div className="flex-1 space-y-3 p-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="ml-auto h-10 w-2/3" />
          <Skeleton className="h-10 w-1/3" />
        </div>
      )}

      {isError && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-destructive">
          <p>Erro ao carregar as mensagens.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {data && <MessageList messages={data} />}
    </div>
  );
}
```

- [ ] **Step 5: `app/(inbox)/conversations/[id]/page.tsx`**

```tsx
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getMessages } from "@/lib/api";
import { getQueryClient } from "@/lib/get-query-client";
import { queryKeys } from "@/lib/query-keys";
import { ChatPanel } from "@/components/chat/chat-panel";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.messages(id),
    queryFn: () => getMessages(id),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ChatPanel id={id} />
    </HydrationBoundary>
  );
}
```

- [ ] **Step 6: `app/(inbox)/conversations/[id]/loading.tsx`**

```tsx
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <Skeleton className="size-9 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
      <div className="flex-1 space-y-3 p-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="ml-auto h-10 w-2/3" />
      </div>
    </div>
  );
}
```

- [ ] **Step 7: `app/(inbox)/conversations/[id]/error.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-sm text-destructive">Algo deu errado ao abrir esta conversa.</p>
      <Button variant="outline" size="sm" onClick={reset}>
        Tentar de novo
      </Button>
    </div>
  );
}
```

- [ ] **Step 8: Verificar build**

Run: `npm run build`
Expected: compila. Abrir `/conversations/<id>` mostra header + mensagens agrupadas por dia, auto-scroll ao fim.

- [ ] **Step 9: Commit**

```bash
git add app components/chat
git commit -m "feat: tela de chat com mensagens agrupadas por dia, loading e erro"
```

---

## Task 10: Composer (compound) + botão IA + integração

**Files:**
- Create: `components/chat/message-composer.tsx`, `components/chat/suggest-button.tsx`
- Modify: `components/chat/chat-panel.tsx` (montar composer)

**Interfaces:**
- Consumes: `useSendMessage`, `useSuggestReply`, `Textarea`, `Button`, `Tooltip`, ícones lucide (`Send`, `Sparkles`, `Loader2`).
- Produces: `<MessageComposer conversationId />` compound (`Composer.Input`, `Composer.SuggestButton`, `Composer.Send`) via context interno; Enter envia, Shift+Enter quebra linha.

- [ ] **Step 1: `components/chat/suggest-button.tsx`**

```tsx
"use client";

import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSuggestReply } from "@/hooks/use-suggest-reply";

export function SuggestButton({ conversationId, onSuggestion }: { conversationId: string; onSuggestion: (text: string) => void }) {
  const { mutate, isPending } = useSuggestReply(conversationId);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-busy={isPending}
      disabled={isPending}
      onClick={() => mutate(undefined, { onSuccess: (s) => onSuggestion(s.suggestion) })}
    >
      {isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
      Sugerir com IA
    </Button>
  );
}
```

- [ ] **Step 2: `components/chat/message-composer.tsx`**

```tsx
"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useSendMessage } from "@/hooks/use-send-message";
import { SuggestButton } from "./suggest-button";

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const [text, setText] = useState("");
  const { mutate, isPending } = useSendMessage(conversationId);

  function submit() {
    const trimmed = text.trim();
    if (!trimmed || isPending) return;
    mutate(trimmed);
    setText("");
  }

  return (
    <div className="border-t p-3">
      <div className="mb-2">
        <SuggestButton conversationId={conversationId} onSuggestion={setText} />
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="composer" className="sr-only">
          Mensagem
        </label>
        <Textarea
          id="composer"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder="Digite uma mensagem"
          className="max-h-32 min-h-9 flex-1 resize-none"
        />
        <Button type="submit" size="icon" aria-label="Enviar mensagem" disabled={!text.trim() || isPending}>
          <Send />
        </Button>
      </form>
    </div>
  );
}
```

Nota de composition: o composer mantém um único estado `text` e injeta no `SuggestButton` via `onSuggestion`; o botão IA preenche o mesmo campo. Estado de envio fica no hook. Mantém responsabilidade única por componente.

- [ ] **Step 3: Montar composer em `components/chat/chat-panel.tsx`**

Adicionar import:
```tsx
import { MessageComposer } from "./message-composer";
```
E, dentro do `<div className="flex h-full flex-col">`, após o bloco de mensagens (depois de `{data && <MessageList .../>}`), antes de fechar a div:
```tsx
{data && <MessageComposer conversationId={id} />}
```

- [ ] **Step 4: Verificar build + foco no composer**

Run: `npm run build`
Expected: compila. Enviar mensagem mostra bolha otimista na hora; botão IA preenche o textarea.

- [ ] **Step 5: Commit**

```bash
git add components/chat
git commit -m "feat: composer com envio otimista e botão de sugestão IA"
```

---

## Task 11: Responsivo mobile + polish de a11y + README

**Files:**
- Modify: `app/(inbox)/layout.tsx` (mostrar chat sobre a lista no mobile quando há conversa)
- Modify: `README.md` (decisões de arquitetura)

**Interfaces:**
- Produces: comportamento mobile (lista vira tela cheia; ao abrir conversa, chat cobre); README com seção de decisões e "o que faria com mais tempo".

- [ ] **Step 1: Ajustar layout para mobile**

O problema: hoje `<section>` do chat é `hidden md:block`, então no mobile a conversa nunca aparece. Solução sem rota extra: a presença do segmento `[id]` injeta `children` ≠ página vazia. Usar parallel/cobertura via CSS condicionada por rota. Implementação simples: tornar a lista `hidden` no mobile quando uma conversa está aberta, e o chat `block`.

Trocar o corpo do `return` de `app/(inbox)/layout.tsx` por um wrapper Client que lê `useSelectedLayoutSegments`. Criar `components/inbox/inbox-shell.tsx`:

```tsx
"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { cn } from "@/lib/utils";
import { ConversationListPanel } from "./conversation-list-panel";

export function InboxShell({ children }: { children: React.ReactNode }) {
  const segments = useSelectedLayoutSegments();
  const chatOpen = segments.length > 0;

  return (
    <div className="grid h-dvh grid-cols-1 md:grid-cols-[20rem_1fr]">
      <div className={cn("h-full min-h-0", chatOpen && "hidden md:block")}>
        <ConversationListPanel />
      </div>
      <section className={cn("h-full min-w-0", chatOpen ? "block" : "hidden md:block")}>
        {children}
      </section>
    </div>
  );
}
```

E `app/(inbox)/layout.tsx` passa a usar `InboxShell` no lugar do markup inline (mantendo o `HydrationBoundary` e o prefetch):

```tsx
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getConversations } from "@/lib/api";
import { getQueryClient } from "@/lib/get-query-client";
import { queryKeys } from "@/lib/query-keys";
import { InboxShell } from "@/components/inbox/inbox-shell";

export default async function InboxLayout({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({ queryKey: queryKeys.conversations, queryFn: getConversations });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <InboxShell>{children}</InboxShell>
    </HydrationBoundary>
  );
}
```

- [ ] **Step 2: Verificar build**

Run: `npm run build`
Expected: compila. Mobile: `/` mostra só a lista; `/conversations/:id` mostra só o chat (com botão voltar do header). Desktop: two-pane.

- [ ] **Step 3: Reescrever `README.md`**

Substituir o conteúdo por um README próprio com: como rodar (`cp .env.example .env.local`, `npm install`, `npm run dev`), decisões de arquitetura (two-pane + rota, Server prefetch + hydration, polling + otimista, composition patterns, ky), estrutura de pastas, e seção "O que faria com mais tempo" (SSE/WebSocket, virtualização, paginação de mensagens, testes de componente/E2E). Manter menção ao backend hospedado e às rotas da API.

- [ ] **Step 4: Verificação final**

Run: `npm run typecheck && npm test && npm run build`
Expected: todos verdes.

- [ ] **Step 5: Commit**

```bash
git add app components/inbox/inbox-shell.tsx README.md
git commit -m "feat: layout responsivo mobile e README com decisões de arquitetura"
```

---

## Self-Review

**1. Spec coverage:**
- Lista de conversas (busca, não-lidas, última msg, hora) → Task 6. ✓
- Tela de chat (bolhas in/out, timestamps) → Task 9. ✓
- Envio otimista → Task 7 + Task 10. ✓
- Sugerir IA → Task 8 + Task 10. ✓
- Estados loading/erro/vazio → Tasks 6, 9 (+ loading.tsx/error.tsx). ✓
- Polling lista 8s / chat 4s → Task 3. ✓
- Server prefetch + hydration → Tasks 2, 5, 9. ✓
- shadcn/ui → Task 4. ✓
- a11y (aria-current, labels, time, aria-busy) → Tasks 6, 9, 10. ✓
- Responsivo → Task 11. ✓
- README + "com mais tempo" → Task 11. ✓

**2. Placeholder scan:** Sem TBD/TODO. Todo step de código mostra o código. Task 5 e 9 usam stubs explicitamente substituídos em tasks posteriores (declarado).

**3. Type consistency:** `queryKeys.messages(id)` usado igual em todas as tasks. `buildOptimisticMessage(text, id)` definido na Task 7 e usado na Task 7. `Message`/`Conversation` sempre de `@/lib/api`. `ConversationListPanel` criado stub (Task 5) e completado (Task 6) — mesma assinatura (sem props). `InboxShell` introduzido na Task 11 substitui markup inline da Task 5 (declarado).

Notas de risco a validar na execução:
- Nomes exatos dos componentes shadcn (`Avatar`/`AvatarFallback`, `ScrollArea`, `Textarea`, `Toaster`) podem variar conforme o registry base-mira; ajustar imports ao gerado.
- `useParams` na lista funciona porque a lista vive no layout que envolve o segmento `[id]`.
