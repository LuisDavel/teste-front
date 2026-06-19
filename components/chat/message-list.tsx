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
    <ScrollArea className="min-h-0 flex-1">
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
