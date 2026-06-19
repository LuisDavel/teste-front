"use client";

import { useQuery } from "@tanstack/react-query";
import { getMessages } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export function useMessages(id: string) {
  return useQuery({
    queryKey: queryKeys.messages(id),
    queryFn: () => getMessages(id),
    enabled: Boolean(id),
    refetchInterval: 4_000,
  });
}
