import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getConversations } from "@/lib/api";
import { getQueryClient } from "@/lib/get-query-client";
import { queryKeys } from "@/lib/query-keys";
import { ConversationListPanel } from "@/components/inbox/conversation-list-panel";

export default async function InboxLayout({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.conversations,
    queryFn: getConversations,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div className="grid h-dvh grid-cols-1 md:grid-cols-[20rem_1fr]">
        <ConversationListPanel />
        <section className="hidden h-full min-w-0 md:block">{children}</section>
      </div>
    </HydrationBoundary>
  );
}
