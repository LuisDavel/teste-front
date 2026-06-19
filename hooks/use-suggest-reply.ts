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
