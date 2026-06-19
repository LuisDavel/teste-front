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
