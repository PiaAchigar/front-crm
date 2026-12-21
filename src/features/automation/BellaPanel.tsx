import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchBellaConfig, updateBellaConfig } from "../../api/bella";
import { ComoDecideBella } from "./ComoDecideBella";

const CUANDO = "{cuándo}";

/** Interruptores de Bella y del aviso fuera de horario. Los de cada respuesta
 *  automática están en "Reglas": conviven y se prenden por separado. */
export function BellaPanel({ canManage }: { canManage: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["bella-config"], queryFn: fetchBellaConfig });
  const guardar = useMutation({
    mutationFn: updateBellaConfig,
    onSuccess: (nueva) => {
      qc.setQueryData(["bella-config"], nueva);
      qc.invalidateQueries({ queryKey: ["borrador"] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
  const [texto, setTexto] = useState("");
  const guardado = data?.afterHoursText;
  useEffect(() => {
    if (guardado !== undefined) setTexto(guardado);
  }, [guardado]);

  if (isLoading) return <p className="text-sm text-ink-soft">Cargando…</p>;
  if (isError || !data) return <p className="text-sm text-red-600">No pudimos cargar la configuración de Bella.</p>;

  const faltaCuando = !texto.includes(CUANDO);
  const tarjeta = "flex flex-col gap-2 rounded-xl border border-surface-highest bg-surface-low p-4";
  const { enviados, editados, descartados } = data.conteo;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <section className={tarjeta}>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={data.isEnabled}
            disabled={!canManage || guardar.isPending}
            onChange={(e) => guardar.mutate({ isEnabled: e.target.checked })}
          />
          Bella activa
        </label>
        <p className="text-sm text-ink-soft">
          Escribe borradores en las conversaciones que le asignes en el Inbox. No le manda nada a la
          clienta: alguien del equipo envía, edita o descarta.
        </p>
        <p className="text-sm text-ink-soft">
          Las respuestas automáticas de la solapa Reglas siguen andando aparte. Si una contesta primero,
          Bella completa sólo lo que falte.
        </p>
        <p className="text-xs text-ink-soft">
          Últimos 30 días: {enviados} enviados sin cambios · {editados} editados · {descartados} descartados
        </p>
      </section>

      <section className={tarjeta}>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={data.afterHoursEnabled}
            disabled={!canManage || guardar.isPending}
            onChange={(e) => guardar.mutate({ afterHoursEnabled: e.target.checked })}
          />
          Aviso fuera de horario activo
        </label>
        <p className="text-sm text-ink-soft">
          Es un texto fijo, sin IA. Sale por WhatsApp una sola vez por cierre en cada conversación. El día
          y la hora salen de los horarios de atención cargados en el dashboard.
        </p>
        <label className="text-sm" htmlFor="texto-fuera-de-horario">
          Texto
        </label>
        <textarea
          id="texto-fuera-de-horario"
          className="rounded border border-surface-highest bg-surface px-3 py-2 text-sm"
          rows={3}
          maxLength={500}
          value={texto}
          disabled={!canManage}
          onChange={(e) => setTexto(e.target.value)}
        />
        {faltaCuando ? (
          <p className="text-xs text-red-600">El texto tiene que incluir {CUANDO}.</p>
        ) : (
          <p className="text-xs text-ink-soft">
            Se va a leer: “{texto.replaceAll(CUANDO, data.proximaApertura ?? "mañana a partir de las 8")}”
            {data.proximaApertura ? "" : " (ejemplo)"}
          </p>
        )}
        {!data.hayHorarios && (
          <p className="text-xs text-amber-800">
            ⚠️ No hay horarios de atención cargados: el aviso no se manda.
          </p>
        )}
        {canManage && (
          <button
            className="self-start rounded-full bg-primary px-4 py-1.5 text-sm text-white hover:bg-primary-dark disabled:opacity-50"
            disabled={faltaCuando || texto.trim() === data.afterHoursText || guardar.isPending}
            onClick={() => guardar.mutate({ afterHoursText: texto.trim() })}
          >
            Guardar texto
          </button>
        )}
      </section>
      {guardar.isError && <p className="text-sm text-red-600">{(guardar.error as Error).message}</p>}
      <ComoDecideBella />
    </div>
  );
}
