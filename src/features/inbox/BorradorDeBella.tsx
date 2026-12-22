import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type Borrador,
  descartarBorrador,
  fetchBellaConfig,
  fetchBorrador,
  pedirBorrador,
} from "../../api/bella";

/** Mientras escribe se consulta más seguido. */
const CADA_MS = { escribiendo: 2000, quieto: 5000 };

/** Lo que Bella propone contestar, arriba del campo de texto. Sólo se monta en
 *  las conversaciones asignadas a ella. */
export function BorradorDeBella({
  conversationId,
  canEdit,
  enviando,
  editandoId,
  onEnviar,
  onEditar,
}: {
  conversationId: string;
  canEdit: boolean;
  enviando: boolean;
  editandoId: string | null;
  onEnviar: (b: Borrador) => void;
  onEditar: (b: Borrador) => void;
}) {
  const qc = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["bella-config"], queryFn: fetchBellaConfig });
  const { data } = useQuery({
    queryKey: ["borrador", conversationId],
    queryFn: () => fetchBorrador(conversationId),
    refetchInterval: (q) =>
      q.state.data?.borrador?.status === "generating" ? CADA_MS.escribiendo : CADA_MS.quieto,
  });
  const refrescar = () => {
    qc.invalidateQueries({ queryKey: ["borrador", conversationId] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  };
  const pedir = useMutation({ mutationFn: () => pedirBorrador(conversationId), onSettled: refrescar });
  const descartar = useMutation({
    mutationFn: (id: string) => descartarBorrador(conversationId, id),
    onSettled: refrescar,
  });

  const marco = "border-t border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-950";
  const boton = "rounded-full border border-violet-300 px-3 py-1 text-xs hover:bg-violet-100 disabled:opacity-50";

  if (config && !config.isEnabled) {
    return (
      <p className={`${marco} text-xs`}>
        🤖 Esta conversación es de Bella, pero está apagada. Se prende en Automatización → Bella IA.
      </p>
    );
  }
  if (!data) return null;
  const b = data.borrador;

  if (!b) {
    if (!canEdit) return null;
    return (
      <div className={`${marco} flex flex-wrap items-center gap-2 text-xs`}>
        <button className={boton} disabled={pedir.isPending} onClick={() => pedir.mutate()}>
          🤖 Pedirle un borrador a Bella
        </button>
        {pedir.isError && <span>{(pedir.error as Error).message}</span>}
      </div>
    );
  }
  if (b.status === "generating") {
    return <p className={`${marco} text-xs`}>🤖 Bella está escribiendo un borrador…</p>;
  }
  if (b.status === "failed") {
    return (
      <div className={`${marco} flex flex-wrap items-center gap-2 text-xs`}>
        <span>🤖 Bella no pudo escribir el borrador{b.reason ? `: ${b.reason}` : ""}</span>
        {canEdit && (
          <button className={boton} disabled={pedir.isPending} onClick={() => pedir.mutate()}>
            Reintentar
          </button>
        )}
      </div>
    );
  }
  if (editandoId === b.id) {
    return (
      <p className={`${marco} text-xs`}>🤖 Estás editando el borrador de Bella. Se envía con el botón de abajo.</p>
    );
  }

  return (
    <div className={marco} role="region" aria-label="Borrador de Bella">
      {b.needsHuman ? (
        <p className="text-xs font-semibold">
          👤 Bella pide que conteste una persona{b.reason ? `: ${b.reason}` : ""}
        </p>
      ) : (
        <p className="text-xs font-semibold">🤖 Borrador de Bella: la clienta todavía no lo ve</p>
      )}
      {b.reservation && (
        <p className="mt-1 text-xs font-semibold">🤖 Al enviar, se reserva: {b.reservation.etiqueta} · vence en 24 h</p>
      )}
      {b.content && <p className="mt-1 whitespace-pre-wrap">{b.content}</p>}
      {b.warnings.map((w) => (
        <p key={w} className="mt-1 text-xs text-amber-800">
          ⚠️ {w}
        </p>
      ))}
      {canEdit && (
        <div className="mt-2 flex flex-wrap gap-2">
          {b.content && (
            <>
              <button
                className="rounded-full bg-primary px-3 py-1 text-xs text-white hover:bg-primary-dark disabled:opacity-50"
                disabled={enviando}
                onClick={() => onEnviar(b)}
              >
                {enviando ? "Enviando…" : "Enviar borrador"}
              </button>
              <button className={boton} disabled={enviando} onClick={() => onEditar(b)}>
                Editar
              </button>
            </>
          )}
          <button
            className={boton}
            disabled={enviando || descartar.isPending}
            onClick={() => descartar.mutate(b.id)}
          >
            Descartar
          </button>
        </div>
      )}
    </div>
  );
}
