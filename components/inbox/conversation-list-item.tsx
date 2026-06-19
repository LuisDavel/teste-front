import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import type { Conversation } from "@/lib/api";

function initials(name: string): string {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export function ConversationListItem({ conversation, active }: { conversation: Conversation; active: boolean }) {
  return (
    <li>
      <Link
        href={`/conversations/${conversation.id}`}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted",
          active && "bg-muted",
        )}
      >
        <Avatar className="size-10 shrink-0" style={{ backgroundColor: conversation.avatarColor }}>
          <AvatarFallback style={{ backgroundColor: conversation.avatarColor }} className="text-white">
            {initials(conversation.contactName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-medium">{conversation.contactName}</span>
            <time dateTime={conversation.lastMessageAt} className="shrink-0 text-xs text-muted-foreground">
              {formatTime(conversation.lastMessageAt)}
            </time>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs text-muted-foreground">{conversation.lastMessage}</span>
            {conversation.unread > 0 && (
              <Badge className="shrink-0" aria-label={`${conversation.unread} não lidas`}>
                {conversation.unread}
              </Badge>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}
