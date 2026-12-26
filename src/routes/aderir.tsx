import { createFileRoute } from "@tanstack/react-router";
import { ForBusinessesPage, type EmpresasSearch } from "./empresas.index";

export const Route = createFileRoute("/aderir")({
  validateSearch: (search: Record<string, unknown>): EmpresasSearch => {
    const result: EmpresasSearch = {};
    for (const key of ["renovar", "pagamento", "plano", "periodo", "negocio", "concelho"] as const) {
      const value = search[key];
      if (typeof value === "string" && value) result[key] = value.slice(0, 160);
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Aderir & Parceiros — Portugal365 (PT365)" },
      {
        name: "description",
        content:
          "Gera o teu Kit QR GRÁTIS ou escolhe um plano sem comissões para Comércio Local, Operadores Turísticos e Destaques por Zona no Portugal365.",
      },
    ],
  }),
  component: () => <ForBusinessesPage />,
});
