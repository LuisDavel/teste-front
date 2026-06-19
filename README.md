# Inbox de Atendimento WhatsApp com IA

Interface de atendimento via WhatsApp construída com Next.js App Router, React Query e shadcn/ui.

---

## Como rodar

```bash
# 1. Configure as variáveis de ambiente (URL do backend já preenchida)
cp .env.example .env.local

# 2. Instale as dependências
npm install

# 3. Inicie o servidor de desenvolvimento
npm run dev   # http://localhost:3000
```

O backend já está hospedado — a URL `NEXT_PUBLIC_API_URL` no `.env.example` aponta para ele. Nenhuma configuração adicional é necessária.

### Rotas da API

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/me` | Perfil do atendente logado |
| GET | `/conversations` | Lista de conversas |
| GET | `/conversations/:id/messages` | Mensagens de uma conversa |
| POST | `/conversations/:id/messages` | Envia mensagem `{ text }` |
| POST | `/ai/suggest` | Sugestão de resposta da IA `{ conversationId }` |

---

## Decisões de arquitetura

### Layout two-pane e URL como fonte da verdade

O app usa um layout em duas colunas (lista à esquerda, chat à direita) implementado com CSS Grid. A conversa selecionada é representada pela rota `/conversations/[id]` — a URL é a única fonte da verdade para qual conversa está aberta, sem estado global ou Context para isso.

No mobile, um componente Client (`InboxShell`) lê `useSelectedLayoutSegments` para saber se há uma conversa aberta: se sim, oculta a lista e exibe o chat em tela cheia; caso contrário, exibe somente a lista. No desktop, as duas colunas coexistem.

### Server Components com prefetch + HydrationBoundary

O layout `(inbox)/layout.tsx` é um Server Component assíncrono que faz o prefetch da lista de conversas via `queryClient.prefetchQuery` e serializa o cache com `dehydrate`. O `HydrationBoundary` repassa esse estado ao cliente, de modo que a lista é renderizada sem waterfall — o HTML já chega populado ao browser.

### React Query no cliente

- **Polling**: lista de conversas revalidada a cada 8 s; mensagens do chat a cada 4 s.
- **Update otimista**: ao enviar uma mensagem, `onMutate` insere a bolha imediatamente no cache local. Em caso de erro, `onError` executa o rollback para o snapshot anterior. `onSettled` dispara a invalidação para sincronizar com o servidor.

### Composição de componentes

Separação clara entre componentes presentacionais (recebem dados via props) e containers (encapsulam hooks de React Query). Hooks customizados (`useConversations`, `useMessages`, `useSendMessage`, `useSuggestReply`) isolam a lógica de fetching das views, facilitando testes e reuso.

A UI é construída sobre [shadcn/ui](https://ui.shadcn.com/) (que por sua vez usa Radix UI e Tailwind CSS), garantindo acessibilidade (roles, aria-labels, aria-busy, `<time>` com `dateTime`) sem abrir mão de customização visual.

### Cliente HTTP

Usa **ky** no lugar de axios: menor bundle, baseado em `fetch` nativo, e API baseada em Promises sem necessidade de adaptadores. A instância tipada fica em `lib/api.ts`.

### Next.js

Projeto criado com Next.js 16 (App Router).

---

## Estrutura de pastas

```
app/
  (inbox)/
    layout.tsx           # Server Component: prefetch + HydrationBoundary
    page.tsx             # Placeholder (desktop: estado vazio)
    conversations/
      [id]/
        page.tsx         # Tela de chat
        loading.tsx
        error.tsx

components/
  inbox/
    inbox-shell.tsx      # Client: layout responsivo via useSelectedLayoutSegments
    conversation-list-panel.tsx
    conversation-list-item.tsx
    conversation-search.tsx
    empty-list.tsx
  chat/
    chat-panel.tsx
    message-bubble.tsx
    message-composer.tsx

hooks/
  use-conversations.ts
  use-messages.ts
  use-send-message.ts
  use-suggest-reply.ts

lib/
  api.ts                 # Cliente ky + tipos
  get-query-client.ts
  query-keys.ts
  utils.ts
```

---

## O que faria com mais tempo

- **SSE ou WebSocket** no lugar de polling: reduz latência e elimina requisições desnecessárias quando não há novas mensagens.
- **Virtualização da lista** de conversas (TanStack Virtual) para suportar grandes volumes sem degradação de performance.
- **Paginação de mensagens** com cursor, carregando histórico mais antigo sob demanda (infinite scroll para cima).
- **Testes de componente** com Testing Library para os casos críticos (envio otimista, rollback de erro, estados de loading/vazio).
- **Testes E2E** com Playwright cobrindo o fluxo principal: abrir conversa → enviar mensagem → confirmar aparição da bolha.
