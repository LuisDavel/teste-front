import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/format";
import type { Message } from "@/lib/api";

export function MessageBubble({ message }: { message: Message }) {
  const out = message.direction === "out";
  return (
    <div className={cn("flex", out ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[75%] rounded-lg px-3 py-2 text-sm",
          out ? "bg-primary text-primary-foreground" : "bg-muted",
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <time dateTime={message.createdAt} className="mt-1 block text-right text-[10px] opacity-70">
          {formatTime(message.createdAt)}
        </time>
      </div>
    </div>
  );
}
