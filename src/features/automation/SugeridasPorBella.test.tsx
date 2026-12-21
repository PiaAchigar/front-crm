import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../../api/faqSuggestions";
import { SugeridasPorBella } from "./SugeridasPorBella";

const SUGERIDA: api.FaqSuggestion = {
  id: "s1", question: "aceptan tarjeta?", answer: "Sí, todas las tarjetas", timesAsked: 3, lastAskedAt: "2026-12-21T10:00:00Z",
};
function montar(lista = [SUGERIDA]) {
  vi.spyOn(api, "fetchFaqSuggestions").mockResolvedValue(lista);
  const agregar = vi.spyOn(api, "addFaqSuggestion").mockResolvedValue({} as never);
  const descartar = vi.spyOn(api, "dismissFaqSuggestion").mockResolvedValue({ ok: true });
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SugeridasPorBella />
    </QueryClientProvider>,
  );
  return { agregar, descartar, container, user: userEvent.setup() };
}

describe("FAQs sugeridas por Bella", () => {
  afterEach(() => vi.restoreAllMocks());

  it("muestra la pregunta, las veces y la respuesta que se envió", async () => {
    montar();
    expect(await screen.findByText("aceptan tarjeta?")).toBeVisible();
    expect(screen.getByText("La preguntaron 3 veces")).toBeVisible();
    expect(screen.getByText(/Sí, todas las tarjetas/)).toBeVisible();
  });

  it("sin sugerencias no muestra nada", async () => {
    const { container } = montar([]);
    await new Promise((r) => setTimeout(r, 0));
    expect(container).toBeEmptyDOMElement();
  });

  it("descartar avisa a la API", async () => {
    const { descartar, user } = montar();
    await user.click(await screen.findByRole("button", { name: "Descartar" }));
    expect(descartar.mock.calls[0]![0]).toBe("s1");
  });

  it("agregar abre el formulario completo y guarda con palabras clave", async () => {
    const { agregar, user } = montar();
    await user.click(await screen.findByRole("button", { name: "Agregar" }));
    expect(screen.getByLabelText("Pregunta")).toHaveValue("aceptan tarjeta?");
    expect(screen.getByLabelText("Respuesta")).toHaveValue("Sí, todas las tarjetas");
    await user.type(screen.getByLabelText(/Palabras clave/), "tarjeta, credito");
    await user.click(screen.getByRole("button", { name: "Agregar a FAQs" }));
    expect(agregar.mock.calls[0]).toEqual(["s1", { question: "aceptan tarjeta?", answer: "Sí, todas las tarjetas", keywords: ["tarjeta", "credito"] }]);
  });
});
