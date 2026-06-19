import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getConversations } from "@/lib/api";
import { getQueryClient } from "@/lib/get-query-client";
import { queryKeys } from "@/lib/query-keys";
import { InboxShell } from "@/components/inbox/inbox-shell";

export default async function InboxLayout({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.conversations,
    queryFn: getConversations,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <InboxShell>{children}</InboxShell>
    </HydrationBoundary>
  );
}
