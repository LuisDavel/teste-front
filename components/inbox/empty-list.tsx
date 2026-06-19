export function EmptyList({ filtered }: { filtered: boolean }) {
  return (
    <div className="p-6 text-center text-sm text-muted-foreground">
      {filtered ? "Nenhuma conversa encontrada." : "Nenhuma conversa por aqui ainda."}
    </div>
  );
}
