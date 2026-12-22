import { etiquetaAgente } from "../../lib/etiqueta-agente";
import { candidatosPorRevisar } from "./candidatosPorRevisar";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchAgentsConIA } from "../../api/deals";
import { fetchMessagesAfter, fetchMessagesBefore, type Message } from "../../api/inbox";
import { CANAL_WEB, metaDeCanal } from "./canal";
import { ResponderFueraDelInbox } from "./ResponderFueraDelInbox";
import { useVinculos } from "../contacts/useContacts";
import { BorradorDeBella } from "./BorradorDeBella";
import { BarraPorRevisar } from "./BarraPorRevisar";
import { useConversation, useSendMessage, useUpdateConversation } from "./useInbox";
import { GuardarClienteModal, sinNombre } from "./GuardarClienteModal";

const POLL_INTERVAL_MS = 5000;
const LOAD_OLDER_THRESHOLD_PX = 100;

export function ConversationThread({
  conversationId,
  canEdit,
  onResolved,
}: {
  conversationId: string;
  canEdit: boolean;
  /** La conversación pudo fusionarse en otra al elegir titular: recibe el id que quedó. */
  onResolved?: (conversationId: string) => void;
}) {
  const { data, isLoading, isError } = useConversation(conversationId);
  const { data: agents = [] } = useQuery({ queryKey: ["agents", "conIA"], queryFn: fetchAgentsConIA });
  const send = useSendMessage();
  const update = useUpdateConversation();
  const [guardando, setGuardando] = useState(false);
  const [draft, setDraft] = useState("");
  /** El borrador de Bella que se pasó al campo de texto para editarlo. */
  const [editandoId, setEditandoId] = useState<string | null>(null);
  /** El borrador que se edita proponía una reserva: si su envío falla, el
   *  "te reservé…" no puede quedar en el campo para mandarlo a mano. */
  const [editandoConReserva, setEditandoConReserva] = useState(false);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const porRevisar = data?.conversation.needsContactReview === true;
  const contactId = data?.conversation.contactId ?? null;
  const { data: vinculos } = useVinculos(porRevisar ? contactId : null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const seededConversationId = useRef<string | null>(null);
  const scrolledOnMount = useRef<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [oldestCursor, setOldestCursor] = useState<string | null>(null);
  const [newestCursor, setNewestCursor] = useState<string | null>(null);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  // Reinicia el estado local al cambiar de conversación, para no mostrar
  // mensajes de la anterior mientras carga la nueva.
  useEffect(() => {
    seededConversationId.current = null;
    setMessages([]);
    setOldestCursor(null);
    setNewestCursor(null);
    setHasMoreOlder(false);
    setEditandoId(null);
  }, [conversationId]);

  // Siembra el estado local desde la carga inicial de la conversación. Solo
  // una vez por conversación — de ahí en más el estado local es la fuente
  // de verdad (cargar-anteriores, polling y envío lo mutan directo).
  useEffect(() => {
    if (!data || seededConversationId.current === conversationId) return;
    seededConversationId.current = conversationId;
    setMessages(data.messages);
    setOldestCursor(data.oldestCursor);
    setNewestCursor(data.newestCursor);
    setHasMoreOlder(data.hasMoreOlder);
  }, [data, conversationId]);

  // Scroll al fondo la primera vez que la conversación trae mensajes.
  useEffect(() => {
    if (messages.length === 0 || scrolledOnMount.current === conversationId) return;
    scrolledOnMount.current = conversationId;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversationId, messages]);

  // Polling: mientras el hilo está montado, pregunta cada 5s si hay
  // mensajes nuevos desde el último cursor conocido (mensajes del cliente
  // vía webhook, que no disparan ninguna invalidación de React Query).
  useEffect(() => {
    const interval = setInterval(async () => {
      const page = await fetchMessagesAfter(conversationId, newestCursor);
      if (page.messages.length === 0) return;
      setMessages((prev) => {
        const knownIds = new Set(prev.map((m) => m.id));
        const fresh = page.messages.filter((m) => !knownIds.has(m.id));
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });
      setNewestCursor(page.newestCursor);
      // requestAnimationFrame: hay que esperar a que React pinte los
      // mensajes nuevos en el DOM antes de leer scrollHeight — si no, se
      // lee el alto viejo (mismo motivo que en loadOlder más abajo).
      requestAnimationFrame(() => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      });
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [conversationId, newestCursor]);

  async function loadOlder() {
    if (!hasMoreOlder || loadingOlder || !oldestCursor) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    const prevScrollHeight = el?.scrollHeight ?? 0;
    try {
      const page = await fetchMessagesBefore(conversationId, oldestCursor);
      setMessages((prev) => [...page.messages, ...prev]);
      setOldestCursor(page.oldestCursor);
      setHasMoreOlder(page.hasMoreOlder);
      requestAnimationFrame(() => {
        if (el) el.scrollTop += el.scrollHeight - prevScrollHeight;
      });
    } finally {
      setLoadingOlder(false);
    }
  }

  function handleScroll() {
    const el = scrollRef.current;
    if (el && el.scrollTop < LOAD_OLDER_THRESHOLD_PX) loadOlder();
  }

  if (isLoading) return <div className="p-4 text-sm text-ink-soft">Cargando hilo…</div>;
  if (isError || !data)
    return <div className="p-4 text-sm text-red-600">No pudimos cargar la conversación.</div>;

  const { conversation } = data;
  const meta = metaDeCanal(conversation.channel);
  const esDeBella = agents.some((a) => a.esIA && a.id === conversation.assignedAgentId);

  function submit() {
    enviar(draft, editandoId ?? undefined);
  }

  function enviar(texto: string, draftId?: string) {
    if (send.isPending) return;
    const content = texto.trim();
    if (!content) return;
    const desdeElCampo = !draftId || draftId === editandoId;
    send.mutate(
      { id: conversationId, content, draftId },
      {
        // Si el borrador venció (entró otro mensaje, o ya lo mandó alguien), el
        // texto queda en el campo y se puede mandar como un mensaje común. Si
        // reservaba, no: sin la reserva ese texto le promete algo falso.
        onError: () => {
          if (draftId && draftId === editandoId && editandoConReserva) setDraft("");
          setEditandoId(null);
          setEditandoConReserva(false);
        },
        onSuccess: (msg) => {
          // Enviar el borrador directo no pisa lo que se esté escribiendo a mano.
          if (desdeElCampo) setDraft("");
          setEditandoId(null);
          // El polling pudo traerlo antes de que vuelva el envío: no repetirlo.
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          setNewestCursor(`${msg.createdAt}_${msg.id}`);
          requestAnimationFrame(() => {
            const el = scrollRef.current;
            if (el) el.scrollTop = el.scrollHeight;
          });
        },
      },
    );
  }

  return (
    <div className="flex h-full flex-col rounded-xl border border-surface-highest bg-surface-low">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-high p-3">
        <div>
          <h2 className="font-semibold">
            {meta ? `${meta.icon} ` : ""}
            {conversation.contactName ?? "Sin contacto"}
          </h2>
          <p className="text-xs text-ink-soft">{meta?.label ?? conversation.channel}</p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            {contactId && sinNombre(conversation.contactName) && (
              <button
                className="rounded-full border border-primary px-3 py-1 text-xs text-primary hover:bg-surface-high"
                onClick={() => setGuardando(true)}
              >
                + Guardar cliente
              </button>
            )}
            <select
              className="rounded border border-surface-highest bg-surface px-2 py-1 text-xs"
              value={conversation.assignedAgentId ?? ""}
              onChange={(e) =>
                update.mutate({
                  id: conversationId,
                  data: { assignedAgentId: e.target.value || null },
                })
              }
            >
              <option value="">Sin asignar</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {etiquetaAgente(a)}
                </option>
              ))}
            </select>
            <button
              className="rounded-full border border-surface-highest px-3 py-1 text-xs hover:bg-surface-high"
              onClick={() =>
                update.mutate({
                  id: conversationId,
                  data: { status: conversation.status === "closed" ? "open" : "closed" },
                })
              }
            >
              {conversation.status === "closed" ? "Reabrir" : "Cerrar"}
            </button>
          </div>
        )}
      </div>

      {guardando && contactId && (
        <GuardarClienteModal
          contactId={contactId}
          nombreActual={conversation.contactName}
          telefono={conversation.contactPhone ?? conversation.contactName}
          onClose={() => setGuardando(false)}
        />
      )}

      {contactId && (
        <BarraPorRevisar
          porRevisar={porRevisar}
          conversationId={conversationId}
          contactId={contactId}
          candidatos={candidatosPorRevisar({ id: contactId, name: conversation.contactName }, vinculos)}
          canEdit={canEdit}
          onResolved={(id) => onResolved?.(id)}
        />
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto p-3"
      >
        {loadingOlder && (
          <p className="pb-2 text-center text-xs text-ink-soft">Cargando mensajes anteriores…</p>
        )}
        {messages.length === 0 && (
          <p className="text-sm text-ink-soft">Todavía no hay mensajes en este hilo.</p>
        )}
        <div className="flex flex-col gap-2">
          {messages.map((m) => {
            const mine = m.senderType === "agent";
            return (
              <div
                key={m.id}
                className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                  mine ? "self-end bg-primary text-white" : "self-start bg-surface-high text-ink"
                }`}
              >
                <span className="whitespace-pre-wrap">{m.content}</span>
                {m.mediaUrl && (
                  <a
                    href={m.mediaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 block text-xs underline"
                  >
                    Ver adjunto
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {canEdit && conversation.channel === CANAL_WEB && (
        <ResponderFueraDelInbox
          telefono={conversation.contactPhone}
          email={conversation.contactEmail}
          nombre={conversation.contactName}
          consulta={
            [...messages].reverse().find((m) => m.senderType === "contact")?.content ?? null
          }
        />
      )}
      {esDeBella && conversation.channel !== CANAL_WEB && (
        <BorradorDeBella
          key={conversationId}
          conversationId={conversationId}
          canEdit={canEdit}
          enviando={send.isPending}
          editandoId={editandoId}
          onEnviar={(b) => enviar(b.content ?? "", b.id)}
          onEditar={(b) => {
            setDraft(b.content ?? "");
            setEditandoId(b.id);
            setEditandoConReserva(!!b.reservation);
            campoRef.current?.focus();
          }}
        />
      )}
      {canEdit && conversation.channel !== CANAL_WEB && (
        <div className="border-t border-surface-high p-3">
          <div className="flex gap-2">
            <textarea
              ref={campoRef}
              rows={Math.min(6, draft.split("\n").length + Math.floor(draft.length / 80))}
              className="flex-1 resize-none rounded border border-surface-highest bg-surface px-3 py-2 text-sm"
              placeholder="Escribí un mensaje…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                // Shift+Enter baja de renglón.
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            <button
              className="rounded-full bg-primary px-4 py-2 text-sm text-white hover:bg-primary-dark disabled:opacity-50"
              disabled={send.isPending || !draft.trim()}
              onClick={submit}
            >
              {send.isPending ? "..." : "Enviar"}
            </button>
          </div>
          {send.isError && (
            <p className="mt-1 text-xs text-red-600">{(send.error as Error).message}</p>
          )}
          <p className="mt-1 text-[11px] text-ink-soft">
            Se envía por el canal de la conversación (ej. WhatsApp) y queda guardado en el
            historial.
          </p>
        </div>
      )}
    </div>
  );
}
