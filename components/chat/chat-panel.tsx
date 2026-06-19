"use client";

import { useConversations } from "@/hooks/use-conversations";
import { useMessages } from "@/hooks/use-messages";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChatHeader } from "./chat-header";
import { MessageList } from "./message-list";
import { MessageComposer } from "./message-composer";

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

      {isError && !data && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-destructive">
          <p>Erro ao carregar as mensagens.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {data && <MessageList messages={data} />}
      {data && <MessageComposer conversationId={id} />}
    </div>
  );
}
