"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { cn } from "@/lib/utils";
import { ConversationListPanel } from "./conversation-list-panel";

export function InboxShell({ children }: { children: React.ReactNode }) {
  const segments = useSelectedLayoutSegments();
  const chatOpen = segments.length > 0;

  return (
    <div className="grid h-dvh grid-rows-1 grid-cols-1 overflow-hidden md:grid-cols-[20rem_1fr]">
      <div className={cn("h-full min-h-0", chatOpen && "hidden md:block")}>
        <ConversationListPanel />
      </div>
      <section className={cn("h-full min-h-0 min-w-0", chatOpen ? "block" : "hidden md:block")}>
        {children}
      </section>
    </div>
  );
}
