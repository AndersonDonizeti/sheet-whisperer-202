import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Meu Controle Financeiro" },
      { name: "description", content: "Controle de corridas Uber/99, gastos fixos e empréstimos." },
      { property: "og:title", content: "Meu Controle Financeiro" },
      { property: "og:description", content: "Controle de corridas Uber/99, gastos fixos e empréstimos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
