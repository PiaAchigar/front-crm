import { apiFetch } from "./client";
import type { ChannelType } from "./channels";
import type { Parentesco } from "./contacts";

export type Conversation = {
  id: string;
  contactId: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  /** Además de los canales configurables, "web": el formulario de Contacto del sitio. */
  channel: ChannelType | "web" | null;
  status: "open" | "closed" | null;
  assignedAgentId: string | null;
  messageCount: number | null;
  /** Entró por un número que comparten varias fichas y falta elegir la titular. */
  needsContactReview: boolean;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  /** Qué dejó Bella: un borrador para revisar, o el pedido de que conteste una persona. */
  bella?: "borrador" | "persona" | null;
  createdAt: string;
};

export type Message = {
  id: string;
  senderType: "agent" | "contact" | "system" | null;
  content: string | null;
  mediaUrl: string | null;
  createdAt: string;
};

export type ConversationDetail = {
  conversation: Omit<Conversation, "lastMessagePreview" | "bella">;
  messages: Message[];
  oldestCursor: string | null;
  newestCursor: string | null;
  hasMoreOlder: boolean;
};

export type MessagesPage = {
  messages: Message[];
  oldestCursor: string | null;
  hasMoreOlder: boolean;
};

export type MessagesSince = {
  messages: Message[];
  newestCursor: string | null;
};

export type ConversationFilters = {
  channel?: string;
  status?: string;
  assignedAgentId?: string;
  q?: string;
};

export function fetchConversations(filters: ConversationFilters): Promise<Conversation[]> {
  const qs = new URLSearchParams();
  if (filters.channel) qs.set("channel", filters.channel);
  if (filters.status) qs.set("status", filters.status);
  if (filters.assignedAgentId) qs.set("assignedAgentId", filters.assignedAgentId);
  if (filters.q) qs.set("q", filters.q);
  return apiFetch(`/api/crm/conversations?${qs.toString()}`);
}

export function fetchConversation(id: string): Promise<ConversationDetail> {
  return apiFetch(`/api/crm/conversations/${id}`);
}

export function fetchMessagesBefore(id: string, cursor: string): Promise<MessagesPage> {
  const qs = new URLSearchParams({ before: cursor });
  return apiFetch(`/api/crm/conversations/${id}/messages?${qs.toString()}`);
}

export function fetchMessagesAfter(id: string, cursor: string | null): Promise<MessagesSince> {
  const qs = new URLSearchParams({ after: cursor ?? "" });
  return apiFetch(`/api/crm/conversations/${id}/messages?${qs.toString()}`);
}

export function createConversation(data: {
  contactId: string;
  channel: ChannelType;
}): Promise<Conversation> {
  return apiFetch("/api/crm/conversations", { method: "POST", body: JSON.stringify(data) });
}

/** `draftId`: el borrador de Bella que se envía, tal cual o editado. */
export function sendMessage(id: string, content: string, draftId?: string): Promise<Message> {
  return apiFetch(`/api/crm/conversations/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({ content, draftId }),
  });
}

export function updateConversation(
  id: string,
  data: { status?: "open" | "closed"; assignedAgentId?: string | null },
): Promise<Conversation> {
  return apiFetch(`/api/crm/conversations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export type ResolverContactoInput = {
  titularId: string;
  otros: {
    contactId: string;
    relationship: Parentesco;
    relationshipOther?: string;
  }[];
};

/** Devuelve el id de la conversación que quedó: si la titular ya tenía una del
 *  mismo canal se fusionan, y puede ser otra distinta de `id`. */
export function resolverContacto(
  id: string,
  data: ResolverContactoInput,
): Promise<{ conversationId: string }> {
  return apiFetch(`/api/crm/conversations/${id}/resolver-contacto`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}
