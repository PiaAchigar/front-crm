import { apiFetch } from "./client";

/** Respuesta que propone Bella IA. La clienta no ve nada hasta que alguien la envía. */
export type Borrador = {
  id: string;
  status: "generating" | "pending" | "failed";
  content: string | null;
  /** Bella pide que conteste una persona; `reason` dice por qué. */
  needsHuman: boolean;
  reason: string | null;
  warnings: string[];
  /** La reserva de 24 h que se crea al enviar. La línea la escribe el sistema. */
  reservation: { etiqueta: string } | null;
};

export type BellaConfig = {
  isEnabled: boolean;
  afterHoursEnabled: boolean;
  afterHoursText: string;
  /** "mañana a partir de las 8". null si el local está abierto o no hay horarios. */
  proximaApertura: string | null;
  hayHorarios: boolean;
  conteo: { enviados: number; editados: number; descartados: number };
};

export type BellaConfigPatch = Partial<
  Pick<BellaConfig, "isEnabled" | "afterHoursEnabled" | "afterHoursText">
>;

export function fetchBorrador(conversationId: string): Promise<{ borrador: Borrador | null }> {
  return apiFetch(`/api/crm/conversations/${conversationId}/borrador`);
}

export function pedirBorrador(conversationId: string): Promise<{ ok: true }> {
  return apiFetch(`/api/crm/conversations/${conversationId}/borrador`, { method: "POST" });
}

export function descartarBorrador(conversationId: string, borradorId: string): Promise<{ ok: true }> {
  return apiFetch(`/api/crm/conversations/${conversationId}/borrador/${borradorId}/descartar`, {
    method: "POST",
  });
}

export function fetchBellaConfig(): Promise<BellaConfig> {
  return apiFetch("/api/crm/bella");
}

export function updateBellaConfig(data: BellaConfigPatch): Promise<BellaConfig> {
  return apiFetch("/api/crm/bella", { method: "PATCH", body: JSON.stringify(data) });
}
