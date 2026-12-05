import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell";
import { getLancamentos } from "@/lib/financeiro.functions";
import { brl, formatData } from "@/lib/format";
import { proximasManutencoes } from "@/lib/manutencoes";

export const Route = createFileRoute("/_authenticated/manutencoes")({
  head: () => ({ meta: [
    { title: "Manutenções — Meu Controle Financeiro" },
    { name: "description", content: "Histórico de manutenção do carro e próximos serviços por quilometragem." },
    { property: "og:title", content: "Manutenções — Meu Controle Financeiro" },
    { property: "og:description", content: "Histórico de manutenção do carro e próximos serviços por quilometragem." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Manutencoes,
});

const km = (n: number) => `${n.toLocaleString("pt-BR")} km`;

function Manutencoes() {
  const fetchL = useServerFn(getLancamentos);
  const { data = [], isLoading } = useQuery({ queryKey: ["lancamentos"], queryFn: () => fetchL() });

  const odoAtual = Math.max(0, ...data.filter((l) => l.odometro != null).map((l) => Number(l.odometro)));
  const lista = data.filter((l) => l.categoria === "Manutenção");
  const proximas = proximasManutencoes(lista, odoAtual);
  const total = lista.reduce((s, l) => s + Number(l.valor), 0);

  return (
    <AppShell title="Manutenções">
      <div className="rounded-2xl border border-border bg-card p-4">
        <p className="text-xs text-muted-foreground">Odômetro atual (último registrado)</p>
        <p className="text-2xl font-bold text-primary">{odoAtual ? km(odoAtual) : "—"}</p>
        <p className="mt-1 text-xs text-muted-foreground">Total gasto em manutenção: {brl(total)}</p>
      </div>

      <h2 className="mb-2 mt-6 text-sm font-semibold">Próximas manutenções</h2>
      <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
        {proximas.map((p) => (
          <div key={p.id} className="flex items-center justify-between px-3 py-2.5">
            <div>
              <p className="text-sm font-medium">{p.descricao || "Manutenção"}</p>
              <p className="text-xs text-muted-foreground">em {km(Number(p.proxima_km))}</p>
            </div>
            <span className={`text-sm font-semibold ${p.faltam <= 0 ? "text-expense" : p.faltam <= 1000 ? "text-primary" : "text-income"}`}>
              {p.faltam <= 0 ? `Atrasada ${km(-p.faltam)}` : `Faltam ${km(p.faltam)}`}
            </span>
          </div>
        ))}
        {proximas.length === 0 && <p className="p-4 text-sm text-muted-foreground">Registre uma manutenção em Lançamentos com o km da próxima.</p>}
      </div>

      <h2 className="mb-2 mt-6 text-sm font-semibold">Histórico</h2>
      {isLoading && <p className="text-muted-foreground">Carregando...</p>}
      <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
        {lista.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{l.descricao || "Manutenção"}</p>
              <p className="text-xs text-muted-foreground">
                {formatData(l.data)}{l.odometro != null && ` · ${km(Number(l.odometro))}`}{l.proxima_km != null && ` · próx. ${km(Number(l.proxima_km))}`}
              </p>
            </div>
            <span className="text-sm font-semibold text-expense">−{brl(Number(l.valor))}</span>
          </div>
        ))}
        {!isLoading && lista.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nenhuma manutenção.</p>}
      </div>
    </AppShell>
  );
}
