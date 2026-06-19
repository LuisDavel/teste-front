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
