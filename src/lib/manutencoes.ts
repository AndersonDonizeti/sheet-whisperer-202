type RegistroManutencao = {
  id: string;
  categoria: string;
  descricao: string | null;
  data: string;
  created_at: string | null;
  odometro: number | null;
  proxima_km: number | null;
};

// Normalize formatting, not meaning: different services must remain independent.
export function chaveServico(descricao: string | null) {
  return (descricao ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function proximasManutencoes<T extends RegistroManutencao>(registros: T[], odometroAtual: number) {
  const recentes = registros
    .filter((registro) => registro.categoria === "Manutenção")
    .slice()
    .sort((a, b) => b.data.localeCompare(a.data)
      || (b.odometro ?? -1) - (a.odometro ?? -1)
      || (b.created_at ?? "").localeCompare(a.created_at ?? "")
      || b.id.localeCompare(a.id));
  const porServico = new Map<string, T>();
  for (const registro of recentes) {
    const chave = chaveServico(registro.descricao);
    if (!chave || porServico.has(chave)) continue;
    porServico.set(chave, registro);
  }
  // Select the latest completion before checking its next mileage, so a new
  // completion without a new schedule also retires the previous reminder.
  return [...porServico.values()].flatMap((registro) =>
    registro.proxima_km == null ? [] : [{ ...registro, faltam: registro.proxima_km - odometroAtual }],
  ).sort((a, b) => a.faltam - b.faltam);
}