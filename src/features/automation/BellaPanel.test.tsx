import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../../api/bella";
import { BellaPanel } from "./BellaPanel";

const CONFIG: api.BellaConfig = {
  isEnabled: false, afterHoursEnabled: false, afterHoursText: "Te respondemos {cuándo}.",
  proximaApertura: "el lunes a partir de las 8", hayHorarios: true,
  conteo: { enviados: 3, editados: 2, descartados: 1 },
};
function montar(canManage = true) {
  vi.spyOn(api, "fetchBellaConfig").mockResolvedValue(CONFIG);
  const guardar = vi.spyOn(api, "updateBellaConfig").mockImplementation(async (d) => ({ ...CONFIG, ...d }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BellaPanel canManage={canManage} />
    </QueryClientProvider>,
  );
  return { guardar, user: userEvent.setup() };
}

describe("panel de Bella", () => {
  afterEach(() => vi.restoreAllMocks());

  it("prende a Bella sin tocar el aviso", async () => {
    const { guardar, user } = montar();
    await user.click(await screen.findByLabelText("Bella activa"));
    expect(guardar.mock.calls[0]![0]).toEqual({ isEnabled: true });
    expect((await screen.findByLabelText<HTMLInputElement>("Bella activa")).checked).toBe(true);
  });

  it("muestra cómo se va a leer el aviso y no deja guardar sin {cuándo}", async () => {
    const { user } = montar();
    await screen.findByText(/Te respondemos el lunes a partir de las 8\./);
    const campo = screen.getByLabelText("Texto");
    await user.clear(campo);
    await user.type(campo, "Hola");
    expect(screen.getByText(/tiene que incluir/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Guardar texto" }).disabled).toBe(true);
  });

  it("sin permiso se ve pero no se toca", async () => {
    montar(false);
    expect((await screen.findByLabelText<HTMLInputElement>("Bella activa")).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Guardar texto" })).toBeNull();
  });

  it("explica cómo decide Bella", async () => {
    const { user } = montar();
    await user.click(await screen.findByText("Cómo decide Bella"));
    expect(screen.getByText("Cómo ofrece turnos")).toBeVisible();
    expect(screen.getByText(/primeros 3 días que tienen lugar/)).toBeVisible();
    expect(screen.getByText("Cuándo pasa la charla a una persona")).toBeVisible();
  });

  it("explica la reserva de 24 h y cuándo deriva sin reservar", async () => {
    const { user } = montar();
    await user.click(await screen.findByText("Cómo decide Bella"));
    expect(screen.getByText("Cómo reserva")).toBeVisible();
    expect(screen.getByText(/reserva de 24 horas/)).toBeVisible();
    expect(screen.getByText(/depilación definitiva, para otra persona/)).toBeVisible();
  });
});
