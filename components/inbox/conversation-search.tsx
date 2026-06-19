"use client";

import { Input } from "@/components/ui/input";

export function ConversationSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="p-3">
      <label htmlFor="conversation-search" className="sr-only">
        Buscar conversas
      </label>
      <Input
        id="conversation-search"
        type="search"
        placeholder="Buscar por nome ou telefone"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
