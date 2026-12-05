import { describe, expect, it } from "vitest";
import { proximasManutencoes } from "@/lib/manutencoes";

const registro = (id: string, descricao: string, data: string, odometro: number, proxima_km: number | null) => ({
  id, descricao, data, odometro, proxima_km,
  categoria: "Manutenção", created_at: `${data}T12:00:00Z`,
});

describe("Próximas manutenções", () => {
  it("substitui o filtro de óleo antigo pelo realizado mais recentemente, apesar dos espaços", () => {
    const antigos = registro("antigo", "Filtro de óleo  ", "2026-06-12", 98545, 108545);
    const novo = registro("novo", "Filtro de óleo", "2026-11-19", 107929, 117929);
    const resultado = proximasManutencoes([antigos, novo], 110000);
    expect(resultado.map((item) => [item.id, item.proxima_km, item.faltam])).toEqual([["novo", 117929, 7929]]);
  });

  it("aplica a mesma regra a todos os serviços sem misturar óleo e filtro", () => {
    const resultado = proximasManutencoes([
      registro("oleo-antigo", "Óleo motor", "2026-06-12", 98545, 108545),
      registro("oleo-novo", "  OLEO   MOTOR ", "2026-11-19", 107929, 117929),
      registro("filtro", "Filtro de óleo", "2026-11-19", 107929, 117929),
      registro("freio-antigo", "Pastilha freio", "2026-06-01", 98000, 108000),
      registro("freio-novo", "pastilha freio", "2026-11-20", 108000, 123000),
    ], 110000);
    expect(resultado.map((item) => item.id).sort()).toEqual(["filtro", "freio-novo", "oleo-novo"]);
  });

  it("não ressuscita o alerta antigo quando a manutenção foi feita sem informar a próxima km", () => {
    expect(proximasManutencoes([
      registro("antigo", "Alinhamento", "2026-08-19", 102500, 112500),
      registro("novo", "Alinhamento", "2026-11-19", 113000, null),
    ], 113000)).toEqual([]);
  });

  it("usa a maior quilometragem para duas manutenções no mesmo dia", () => {
    const resultado = proximasManutencoes([
      registro("antigo", "Filtro de óleo", "2026-11-19", 100000, 110000),
      registro("novo", "Filtro de óleo", "2026-11-19", 110000, 120000),
    ], 110000);
    expect(resultado.map((item) => item.proxima_km)).toEqual([120000]);
  });

  it("mantém um alerta vencido se não houve nova manutenção daquele serviço", () => {
    const resultado = proximasManutencoes([registro("filtro", "Filtro de óleo", "2026-06-12", 98545, 108545)], 110000);
    expect(resultado.map((item) => item.faltam)).toEqual([-1455]);
  });
});