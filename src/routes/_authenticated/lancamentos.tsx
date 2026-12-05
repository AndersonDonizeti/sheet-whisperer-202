import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Trash2, Pencil, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  getLancamentos,
  addLancamento,
  updateLancamento,
  deleteLancamento,
} from "@/lib/financeiro.functions";
import { brl, formatData, mesAno, mascaraMoeda, parseMoeda, mascaraDecimal, parseDecimal } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/lancamentos")({
  head: () => ({ meta: [
    { title: "Lançamentos — Meu Controle Financeiro" },
    { name: "description", content: "Registro de corridas, combustível e despesas do carro." },
    { property: "og:title", content: "Lançamentos — Meu Controle Financeiro" },
    { property: "og:description", content: "Registro de corridas, combustível e despesas do carro." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Lancamentos,
});

const hoje = () => new Date().toISOString().slice(0, 10);
const inputCls = "rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary w-full";
const CATS_DESPESA = ["Combustível", "Manutenção", "Alimentação", "Lavagem", "Outros"];

function Lancamentos() {
  const qc = useQueryClient();
  const fetchL = useServerFn(getLancamentos);
  const add = useServerFn(addLancamento);
  const edit = useServerFn(updateLancamento);
  const del = useServerFn(deleteLancamento);
  const { data = [], isLoading } = useQuery({ queryKey: ["lancamentos"], queryFn: () => fetchL() });

  const [editing, setEditing] = useState<string | null>(null);
  const [tipo, setTipo] = useState<"Receita" | "Despesa">("Receita");
  const [plataforma, setPlataforma] = useState("Uber");
  const [categoria, setCategoria] = useState("Combustível");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [dataL, setDataL] = useState(hoje());
  const [combustivel, setCombustivel] = useState("Etanol");
  const [litros, setLitros] = useState("");
  const [odometro, setOdometro] = useState("");
  const [proximaKm, setProximaKm] = useState("");
  const [obs, setObs] = useState("");

  const isCombustivel = tipo === "Despesa" && categoria === "Combustível";
  const isManut = tipo === "Despesa" && categoria === "Manutenção";
  const usaOdo = isCombustivel || isManut;

  // Categorias de despesa: as fixas + as que já existem no histórico (para não perder nenhuma ao editar)
  const catsDespesa = useMemo(() => {
    const extras = [...new Set(data.filter((l) => l.tipo === "Despesa").map((l) => l.categoria))]
      .filter((c) => !CATS_DESPESA.includes(c))
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
    return [...CATS_DESPESA, ...extras];
  }, [data]);

  const payload = () => ({
    data: dataL,
    tipo,
    categoria: tipo === "Receita" ? "Corrida" : categoria,
    descricao: tipo === "Receita" ? plataforma : descricao || (isCombustivel ? combustivel : categoria),
    valor: parseMoeda(valor),
    plataforma: tipo === "Receita" ? plataforma : "",
    obs,
    combustivel: isCombustivel ? combustivel : null,
    litros: isCombustivel && litros ? parseDecimal(litros) || null : null,
    odometro: usaOdo && odometro ? Number(odometro.replace(/\D/g, "")) || null : null,
    proxima_km: isManut && proximaKm ? Number(proximaKm.replace(/\D/g, "")) || null : null,
  });

  const limpar = () => {
    setEditing(null);
    setValor("");
    setDescricao("");
    setLitros("");
    setOdometro("");
    setProximaKm("");
    setObs("");
  };

  const saveM = useMutation({
    mutationFn: () =>
      editing
        ? edit({ data: { id: editing, ...payload() } })
        : add({ data: payload() }),
    onSuccess: () => { limpar(); qc.invalidateQueries({ queryKey: ["lancamentos"] }); },
  });
  const delM = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lancamentos"] }),
  });

  const iniciarEdicao = (l: (typeof data)[number]) => {
    setEditing(l.id);
    setTipo(l.tipo === "Receita" ? "Receita" : "Despesa");
    setPlataforma(l.plataforma || "Uber");
    setCategoria(catsDespesa.includes(l.categoria) ? l.categoria : "Combustível");
    setDescricao(l.tipo === "Receita" ? "" : l.descricao || "");
    setValor(mascaraMoeda(String(Math.round(Number(l.valor) * 100))));
    setDataL(l.data.slice(0, 10));
    setCombustivel(l.combustivel || "Etanol");
    setLitros(l.litros != null ? mascaraDecimal(String(Math.round(Number(l.litros) * 100))) : "");
    setOdometro(l.odometro != null ? String(Number(l.odometro)) : "");
    setProximaKm(l.proxima_km != null ? String(Number(l.proxima_km)) : "");
    setObs(l.obs || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const mesesDisp = useMemo(() => [...new Set(data.map((l) => mesAno(l.data)))], [data]);
  const [filtro, setFiltro] = useState<string>("");
  const mesFiltro = filtro || mesesDisp[0] || "";
  const catsDoHistorico = useMemo(
    () => [...new Set(data.map((l) => l.categoria))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [data],
  );
  const [catFiltro, setCatFiltro] = useState("");

  const lista = data
    .filter((l) => mesAno(l.data) === mesFiltro)
    .filter((l) => !catFiltro || l.categoria === catFiltro);
  const rec = lista.filter((l) => l.tipo === "Receita").reduce((s, l) => s + Number(l.valor), 0);
  const desp = lista.filter((l) => l.tipo === "Despesa").reduce((s, l) => s + Number(l.valor), 0);

  // Consumo: km entre um abastecimento e o anterior ÷ litros desse abastecimento, agrupado por mês
  const consumo = useMemo(() => {
    const abs = data
      .filter((l) => l.categoria === "Combustível" && l.litros != null && l.odometro != null)
      .sort((a, b) => a.data.localeCompare(b.data) || Number(a.odometro) - Number(b.odometro));
    const ano = String(new Date().getFullYear());
    const meses = new Map<string, { km: number; litros: number }>();
    const acum = { km: 0, litros: 0 };
    for (let i = 1; i < abs.length; i++) {
      const km = Number(abs[i]!.odometro) - Number(abs[i - 1]!.odometro);
      const lt = Number(abs[i]!.litros);
      if (km <= 0 || lt <= 0) continue;
      const m = mesAno(abs[i]!.data);
      const cur = meses.get(m) ?? { km: 0, litros: 0 };
      cur.km += km; cur.litros += lt; meses.set(m, cur);
      if (abs[i]!.data.startsWith(ano)) { acum.km += km; acum.litros += lt; }
    }
    if (acum.litros <= 0 && meses.size === 0) return null;
    const porMes = [...meses.entries()].reverse().map(([mes, v]) => ({ mes, ...v, kml: v.km / v.litros }));
    return { ano, acum: acum.litros > 0 ? { ...acum, kml: acum.km / acum.litros } : null, porMes };
  }, [data]);

  return (
    <AppShell title="Lançamentos">
      <form
        onSubmit={(e) => { e.preventDefault(); if (parseMoeda(valor) > 0) saveM.mutate(); }}
        className="rounded-2xl border border-border bg-card p-4"
      >
        {editing && (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-accent px-3 py-2">
            <p className="text-sm font-medium text-accent-foreground">Editando lançamento</p>
            <button
              type="button"
              onClick={limpar}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" /> Cancelar
            </button>
          </div>
        )}
        <div className="mb-3 grid grid-cols-2 gap-2">
          {(["Receita", "Despesa"] as const).map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setTipo(t)}
              className={`rounded-lg py-2 text-sm font-medium ${tipo === t ? (t === "Receita" ? "bg-income text-primary-foreground" : "bg-expense text-destructive-foreground") : "bg-secondary text-secondary-foreground"}`}
            >
              {t === "Receita" ? "+ Corrida" : "− Despesa"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {tipo === "Receita" ? (
            <select value={plataforma} onChange={(e) => setPlataforma(e.target.value)} className={inputCls}>
              <option>Uber</option><option>99</option><option>Outros</option>
            </select>
          ) : (
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={inputCls}>
              {catsDespesa.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
          <input type="date" value={dataL} onChange={(e) => setDataL(e.target.value)} className={inputCls} />
          {tipo === "Despesa" && !isCombustivel && (
            <input placeholder={isManut ? "Serviço (ex: Troca de óleo)" : "Descrição"} value={descricao} onChange={(e) => setDescricao(e.target.value)} className={`${inputCls} col-span-2`} />
          )}
          {isCombustivel && (
            <>
              <select value={combustivel} onChange={(e) => setCombustivel(e.target.value)} className={inputCls}>
                <option>Etanol</option><option>Gasolina</option><option>Gasolina Aditivada</option><option>GNV</option><option>Diesel</option>
              </select>
              <input inputMode="decimal" placeholder="Litros" value={litros} onChange={(e) => setLitros(mascaraDecimal(e.target.value))} className={inputCls} />
            </>
          )}
          {usaOdo && (
            <input inputMode="numeric" placeholder="Odômetro atual (km)" value={odometro} onChange={(e) => setOdometro(e.target.value.replace(/\D/g, ""))} className={`${inputCls} ${isManut ? "" : "col-span-2"}`} />
          )}
          {isManut && (
            <input inputMode="numeric" placeholder="Próxima manutenção (km)" value={proximaKm} onChange={(e) => setProximaKm(e.target.value.replace(/\D/g, ""))} className={inputCls} />
          )}
          <input inputMode="numeric" placeholder="Valor R$ (ex: 1250 = 12,50)" value={valor} onChange={(e) => setValor(mascaraMoeda(e.target.value))} className={`${inputCls} col-span-2 text-lg`} required />
        </div>
        <button type="submit" disabled={saveM.isPending} className="mt-3 w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {saveM.isPending ? "Salvando..." : editing ? "Salvar alterações" : "Adicionar"}
        </button>
      </form>

      {consumo && (
        <div className="mt-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Consumo médio do carro — acumulado {consumo.ano}</p>
          {consumo.acum ? (
            <>
              <p className="mt-0.5 text-2xl font-bold text-primary">{consumo.acum.kml.toFixed(1)} km/L</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {consumo.acum.km.toLocaleString("pt-BR")} km rodados · {consumo.acum.litros.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L abastecidos
              </p>
            </>
          ) : <p className="mt-1 text-sm text-muted-foreground">Sem dados neste ano.</p>}
          {consumo.porMes.length > 0 && (
            <div className="mt-3 border-t border-border pt-2">
              <p className="mb-1 text-xs text-muted-foreground">Por mês</p>
              {consumo.porMes.map((m) => (
                <div key={m.mes} className="flex justify-between py-1 text-sm">
                  <span>{m.mes}</span>
                  <span className="text-muted-foreground">{m.km.toLocaleString("pt-BR")} km · <span className="font-semibold text-foreground">{m.kml.toFixed(1)} km/L</span></span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mb-3 mt-6 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
          <select value={mesFiltro} onChange={(e) => setFiltro(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-input bg-card px-3 py-2 text-sm">
            {mesesDisp.map((m) => <option key={m}>{m}</option>)}
          </select>
          <select value={catFiltro} onChange={(e) => setCatFiltro(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-input bg-card px-3 py-2 text-sm">
            <option value="">Todas as categorias</option>
            {catsDoHistorico.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="shrink-0 text-right text-xs">
          <p className="text-income">+{brl(rec)}</p>
          <p className="text-expense">−{brl(desp)}</p>
        </div>
      </div>

      {isLoading && <p className="text-muted-foreground">Carregando...</p>}
      <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
        {lista.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{l.descricao || l.categoria}</p>
              <p className="text-xs text-muted-foreground">
                {formatData(l.data)} · {l.categoria}
                {l.litros != null && ` · ${Number(l.litros).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L`}
                {l.odometro != null && ` · ${Number(l.odometro).toLocaleString("pt-BR")} km`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className={`text-sm font-semibold ${l.tipo === "Receita" ? "text-income" : "text-expense"}`}>
                {l.tipo === "Receita" ? "+" : "−"}{brl(Number(l.valor))}
              </span>
              <button onClick={() => iniciarEdicao(l)} aria-label="Editar" className="text-muted-foreground hover:text-primary">
                <Pencil className="h-4 w-4" />
              </button>
              <button onClick={() => confirm("Excluir este lançamento?") && delM.mutate(l.id)} aria-label="Excluir" className="text-muted-foreground hover:text-expense">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {!isLoading && lista.length === 0 && <p className="p-4 text-sm text-muted-foreground">Nenhum lançamento.</p>}
      </div>
    </AppShell>
  );
}
