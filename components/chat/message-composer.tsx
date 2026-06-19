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
    setText("");
    mutate(trimmed, { onError: () => setText((cur) => cur || trimmed) });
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
          autoFocus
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
