import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as bella from "../../api/bella";
import * as deals from "../../api/deals";
import * as api from "../../api/inbox";
import { ApiError } from "../../api/client";
import { ConversationThread } from "./ConversationThread";

vi.mock("../../lib/session", () => ({ useCrmSession: () => ({ ready: true, role: "admin" }) }));

const BELLA = { id: "B", fullName: "Bella IA", email: null, nombreCorto: "🤖 Bella IA", esIA: true };
const CONFIG: bella.BellaConfig = {
  isEnabled: true, afterHoursEnabled: false, afterHoursText: "x {cuándo}", proximaApertura: null,
  hayHorarios: true, conteo: { enviados: 0, editados: 0, descartados: 0 },
};
const BORRADOR: bella.Borrador = {
  id: "D1", status: "pending", content: "Sale $14.000 💕", needsHuman: false, reason: null, warnings: [],
  reservation: null,
};

function montar(b: Partial<bella.Borrador> | null, { asignada = "B", config = CONFIG } = {}) {
  vi.spyOn(deals, "fetchAgentsConIA").mockResolvedValue([BELLA]);
  vi.spyOn(api, "fetchMessagesAfter").mockResolvedValue({ messages: [], newestCursor: null });
  vi.spyOn(api, "fetchConversation").mockResolvedValue({
    conversation: {
      id: "C1", contactId: null, contactName: "Ana", contactPhone: null, contactEmail: null,
      channel: "whatsapp", status: "open", assignedAgentId: asignada, messageCount: 0,
      needsContactReview: false, lastMessageAt: null, createdAt: "2026-12-11T09:00:00.000Z",
    },
    messages: [], oldestCursor: null, newestCursor: null, hasMoreOlder: false,
  });
  vi.spyOn(bella, "fetchBellaConfig").mockResolvedValue(config);
  const traer = vi.spyOn(bella, "fetchBorrador").mockResolvedValue({ borrador: b && { ...BORRADOR, ...b } });
  const enviar = vi.spyOn(api, "sendMessage").mockResolvedValue({
    id: "M1", senderType: "agent", content: "ok", mediaUrl: null, createdAt: "2026-12-11T10:00:00.000Z",
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ConversationThread conversationId="C1" canEdit />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { enviar, traer, user: userEvent.setup() };
}

describe("borrador de Bella en el hilo", () => {
  afterEach(() => vi.restoreAllMocks());

  it("enviar manda el texto con el id del borrador, sin pisar lo que se está escribiendo", async () => {
    const { enviar, user } = montar({});
    await screen.findByText(/la clienta todavía no lo ve/);
    await user.type(screen.getByPlaceholderText(/escrib/i), "mío");
    await user.click(screen.getByRole("button", { name: "Enviar borrador" }));
    expect(enviar).toHaveBeenCalledWith("C1", "Sale $14.000 💕", "D1");
    await waitFor(() => expect(enviar).toHaveBeenCalledTimes(1));
    expect(screen.getByPlaceholderText<HTMLTextAreaElement>(/escrib/i).value).toBe("mío");
  });

  it("editar pasa el texto al campo y lo envía como el mismo borrador", async () => {
    const { enviar, user } = montar({});
    await user.click(await screen.findByRole("button", { name: "Editar" }));
    await user.type(screen.getByPlaceholderText(/escrib/i), " ¿Te agendo?");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(enviar).toHaveBeenCalledWith("C1", "Sale $14.000 💕 ¿Te agendo?", "D1");
  });

  it("si el borrador venció, el texto queda y se puede mandar como mensaje propio", async () => {
    const { enviar, user } = montar({});
    enviar.mockRejectedValueOnce(new ApiError(409, "Este borrador ya se envió o ya no está vigente"));
    await user.click(await screen.findByRole("button", { name: "Editar" }));
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText(/ya no está vigente/);
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(enviar).toHaveBeenLastCalledWith("C1", "Sale $14.000 💕");
  });

  it("muestra la reserva que se crea al enviar", async () => {
    montar({ reservation: { etiqueta: "Consulta de Cosmetología · Lunes 14/12 13:00 · Tamara" } });
    expect(
      await screen.findByText("🤖 Al enviar, se reserva: Consulta de Cosmetología · Lunes 14/12 13:00 · Tamara · vence en 24 h"),
    ).toBeVisible();
  });

  it("sin reserva no muestra la línea", async () => {
    montar({});
    await screen.findByText(/la clienta todavía no lo ve/);
    expect(screen.queryByText(/Al enviar, se reserva/)).toBeNull();
  });

  it("si el horario se ocupó, muestra el aviso", async () => {
    const { enviar, user } = montar({ reservation: { etiqueta: "x" } });
    enviar.mockRejectedValueOnce(new ApiError(409, "Ese horario se ocupó recién: Bella armó otro borrador con disculpas."));
    await user.click(await screen.findByRole("button", { name: "Enviar borrador" }));
    expect(await screen.findByText(/Bella armó otro borrador con disculpas/)).toBeVisible();
  });

  it("si falla el envío de un borrador editado que reservaba, el texto no queda para mandarlo a mano", async () => {
    const { enviar, user } = montar({ reservation: { etiqueta: "x" }, content: "Te reservé el lunes" });
    enviar.mockRejectedValueOnce(new ApiError(409, "Ese horario se ocupó recién: Bella armó otro borrador con disculpas."));
    await user.click(await screen.findByRole("button", { name: "Editar" }));
    await user.type(screen.getByPlaceholderText(/escrib/i), " 😊");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText(/Bella armó otro borrador con disculpas/);
    expect(screen.getByPlaceholderText<HTMLTextAreaElement>(/escrib/i).value).toBe("");
  });

  it("si pide una persona y no hay texto, dice el motivo y no ofrece enviar", async () => {
    montar({ needsHuman: true, content: null, reason: "Consulta médica" });
    await screen.findByText(/pide que conteste una persona: Consulta médica/);
    expect(screen.queryByRole("button", { name: "Enviar borrador" })).toBeNull();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeTruthy();
  });

  it("muestra los avisos, y si falló deja reintentar", async () => {
    montar({ warnings: ["Botox no tiene contraindicaciones cargadas"] });
    await screen.findByText(/Botox no tiene contraindicaciones/);
  });

  it("falló: reintentar pide otro", async () => {
    const { user } = montar({ status: "failed", content: null, reason: "La IA tardó demasiado" });
    const pedir = vi.spyOn(bella, "pedirBorrador").mockResolvedValue({ ok: true });
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(pedir).toHaveBeenCalledWith("C1");
  });

  it("apagada lo dice; en una conversación de otra persona no aparece nada", async () => {
    montar(null, { config: { ...CONFIG, isEnabled: false } });
    await screen.findByText(/pero está apagada/);
  });

  it("si no es de Bella, ni consulta", async () => {
    const { traer } = montar({}, { asignada: "OTRA" });
    await screen.findByText(/Ana/);
    expect(traer).not.toHaveBeenCalled();
  });
});
