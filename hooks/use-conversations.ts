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
