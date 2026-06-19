import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ChatHeader({ name, phone, color }: { name: string; phone: string; color: string }) {
  return (
    <header className="flex items-center gap-3 border-b px-4 py-3">
      <Link
        href="/"
        aria-label="Voltar"
        className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "md:hidden")}
      >
        <ArrowLeft />
      </Link>
      <Avatar className="size-9" style={{ backgroundColor: color }}>
        <AvatarFallback style={{ backgroundColor: color }} className="text-white">
          {name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{phone}</p>
      </div>
    </header>
  );
}
