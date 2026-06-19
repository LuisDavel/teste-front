# Design — Telas do Inbox de Atendimento WhatsApp

> Data: 2026-06-18 · Stack: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + shadcn/ui + TanStack Query v5 + ky

## 1. Objetivo

Construir o frontend do inbox de atendimento WhatsApp consumindo a API hospedada
(`lib/api.ts`). Entregar: lista de conversas, tela de chat, envio com update otimista,
sugestão de resposta por IA, estados de loading/erro/vazio e atualização (polling).

Critérios de avaliação (peso): Arquitetura de componentes 25%, Data fetching & estado 25%,
UX & estados 20%, Qualidade do código 20%, Capricho 10%.

## 2. Decisões de arquitetura

| Tema | Decisão | Motivo |
|------|---------|--------|
| Layout/navegação | Two-pane + rota `/conversations/[id]` | URL como fonte da verdade: deep-link, back/forward, refresh. Lista persiste no layout do grupo. |
| UI | shadcn/ui (Base UI + cva + lucide + tailwind-merge) | A11y pronta, compound components reais, capricho. Deps já no `package.json`. |
| Atualização | Polling TanStack Query (lista ~8s, chat ativo ~4s) + `useOptimistic` | Cobre 100% o README sem backend extra. |
| Data fetching | Server prefetch + `dehydrate`/`HydrationBoundary`; polling/otimista no client | Zero flash na 1ª carga; Server vs Client consciente. |
| HTTP | `ky` (`baseUrl`, `.json<T>()`) | Já migrado de axios. |

## 3. Estrutura de rotas

```
app/
├─ (inbox)/
│  ├─ layout.tsx            # Server. Casca two-pane. Prefetch conversations + HydrationBoundary.
│  │                        #   Renderiza <ConversationListPanel/> (persiste entre navegações).
│  ├─ page.tsx              # Server. Pane direito vazio: "selecione uma conversa".
│  └─ conversations/[id]/
│     ├─ page.tsx           # Server. Prefetch messages(id) + HydrationBoundary. Renderiza <ChatPanel/>.
│     ├─ loading.tsx        # Skeleton do chat.
│     └─ error.tsx          # Client. Erro do segmento + retry.
├─ layout.tsx (root)        # Providers (TanStack Query) — já existe.
└─ globals.css
```

- Lista vive no `layout.tsx` do grupo `(inbox)` → não remonta ao trocar conversa; só o segmento `[id]` troca.
- URL `/conversations/:id` é a conversa ativa. `/` mostra inbox com pane direito vazio.
- A landing/`connection-check` atual sai (ou vira o próprio inbox em `/`).
- **Mobile (`< md`)**: CSS apenas. Lista ocupa a tela; ao abrir `[id]`, o chat cobre (`hidden md:block` na lista). Sem rota adicional.

**Server vs Client**: `layout.tsx`/`page.tsx` = Server (prefetch + casca). Interatividade (lista clicável, busca, composer, botão IA, scroll) = ilhas Client.

## 4. Árvore de componentes & composition

```
components/
├─ ui/                      # shadcn: button, input, avatar, badge, scroll-area, skeleton, tooltip
├─ inbox/
│  ├─ conversation-list-panel.tsx   # Client. Busca + lista + estados (loading/erro/vazio).
│  ├─ conversation-list-item.tsx    # Client/presentational. Avatar, nome, preview, hora, badge não-lida.
│  ├─ conversation-search.tsx       # Client. Input de filtro (debounce client-side).
│  └─ empty-list.tsx                # Server. Estado vazio.
└─ chat/
   ├─ chat-panel.tsx        # Client. Orquestra header + lista + composer.
   ├─ chat-header.tsx       # Contato, telefone.
   ├─ message-list.tsx      # Client. Scroll, agrupamento, auto-scroll ao fim, bolha otimista.
   ├─ message-bubble.tsx    # Presentational. Bolha in/out + timestamp + status.
   ├─ message-composer.tsx  # Client. Compound: textarea + enviar + botão IA.
   └─ suggest-button.tsx    # Client. Chama IA, preenche o composer.
```

**Composition patterns** (skills `react-patterns` + `nextjs-best-practices`):

- **Compound component** no Composer: `<Composer>` provê context (texto, setTexto, sending) e
  `<Composer.Input/>`, `<Composer.SuggestButton/>`, `<Composer.Send/>` consomem — slots flexíveis, sem prop-drilling.
- **Presentational vs Container**: `MessageBubble` e `ConversationListItem` puros (props only);
  `MessageList` e os painéis carregam o estado.
- **Composição > configuração**: painéis recebem `children`/slots em vez de muitas flags booleanas.
- Utilitário `cn()` (clsx + tailwind-merge).

## 5. Camada de dados

**Query keys centralizadas** (`lib/query-keys.ts`):

```ts
export const queryKeys = {
  me: ['me'] as const,
  conversations: ['conversations'] as const,
  messages: (id: string) => ['conversations', id, 'messages'] as const,
};
```

**Hooks custom** (encapsulam TanStack Query — telas não chamam `useQuery` cru):

| Hook | Comportamento |
|------|---------------|
| `useMe()` | Perfil do atendente (header). |
| `useConversations()` | Lista, `refetchInterval: 8s`. |
| `useMessages(id)` | Mensagens da conversa ativa, `refetchInterval: 4s`. |
| `useSendMessage(id)` | Mutation + update otimista: bolha aparece na hora (status `sent`), reconcilia no sucesso, reverte + toast no erro. |
| `useSuggestReply(id)` | Mutation IA → retorna sugestão para preencher o composer. |

**Hydration** (`lib/get-query-client.ts`, request-scoped via `cache()`): Server page chama
`prefetchQuery` → `dehydrate` → `<HydrationBoundary>`. Client usa `useQuery` na mesma key = sem flash.

**Update otimista**: `useOptimistic` no `MessageList` para a bolha pendente. `onSettled` invalida
`messages(id)` e `conversations` (atualiza preview/hora/contador de não-lidas da lista).

## 6. Estados, erro e acessibilidade

- **Loading**: `loading.tsx` (skeleton do chat) + skeletons na lista. Com hydration, skeleton aparece só em navegação fria/refetch.
- **Erro**: `error.tsx` no segmento `[id]` com retry. Mutations com erro → toast + reverte otimista. Lista com erro → mensagem inline + botão tentar de novo.
- **Vazio**: sem conversas → empty-state; nenhuma selecionada → placeholder no pane direito; conversa sem mensagens → "inicie a conversa".
- **A11y**: lista com `role="list"` e item ativo com `aria-current`; busca com `<label>`;
  textarea do composer rotulado; botão enviar com `aria-label`; botão IA com `aria-busy` ao carregar;
  foco move para o composer ao abrir conversa; timestamps em `<time dateTime>`. Base UI entrega foco/ARIA dos primitivos.
- **Responsivo**: two-pane em `md+`, stack no mobile (seção 3).

## 7. Fora de escopo (YAGNI)

Auth real, paginação infinita de mensagens, anexos/mídia, multi-agente, suíte E2E completa
(garantia mínima: `typecheck` + `build` verdes).

## 8. O que faria com mais tempo (documentar no README)

SSE/WebSocket no lugar de polling; virtualização da lista de conversas; paginação de mensagens;
testes de componente (Testing Library) e E2E (Playwright).
