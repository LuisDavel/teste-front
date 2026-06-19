import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getMessages } from "@/lib/api";
import { getQueryClient } from "@/lib/get-query-client";
import { queryKeys } from "@/lib/query-keys";
import { ChatPanel } from "@/components/chat/chat-panel";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.messages(id),
    queryFn: () => getMessages(id),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ChatPanel id={id} />
    </HydrationBoundary>
  );
}
