"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-sm text-destructive">Algo deu errado ao abrir esta conversa.</p>
      <Button variant="outline" size="sm" onClick={reset}>
        Tentar de novo
      </Button>
    </div>
  );
}
