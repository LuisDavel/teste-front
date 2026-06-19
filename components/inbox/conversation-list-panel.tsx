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

      <ScrollArea className="min-h-0 flex-1">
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

        {isError && !data && (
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
