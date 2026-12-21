/** Explica, para el equipo, qué hace Bella por su cuenta. Es texto fijo: cuando
 *  cambian las reglas de Bella (api-sistema-central, bella.service.ts), se
 *  actualiza acá. No va en FAQs porque las FAQs las lee Bella para contestar. */
const APARTADOS: { titulo: string; puntos: string[] }[] = [
  {
    titulo: "Qué hace siempre",
    puntos: [
      "Escribe borradores. Nunca envía sola: una persona del equipo envía, edita o descarta cada uno.",
      "Usa sólo lo que está cargado en el sistema: servicios, precios, promos, preguntas frecuentes, horarios y la Agenda. Si un dato no está, no lo inventa: pasa la charla a una persona.",
      "Nunca toca precios, pagos, saldos ni deudas.",
      "Si todavía no saludó en la charla, empieza con \"¡Hola {nombre}! ¿Cómo estás?\".",
    ],
  },
  {
    titulo: "Cómo ofrece turnos",
    puntos: [
      "Busca desde el día que pide la clienta, o desde hoy si no dice. Mira 30 días hacia adelante, hasta 90 días como máximo, y no ofrece nada en las próximas 2 horas.",
      "Ofrece los primeros 3 días que tienen lugar, con la profesional que atiende.",
      "En cada día da 3 horarios repartidos (uno temprano, uno al medio y uno al final), no los 3 primeros. Prefiere horas en punto y medias.",
      "Si pide \"a la mañana\", son horarios antes de las 13:00; \"a la tarde\", desde las 13:00. Si pide una hora puntual, da los 3 horarios más cercanos.",
      "Si para lo que pidió no hay lugar, ofrece lo más cercano y se lo aclara.",
      "Los días y horarios los escribe el sistema leyendo la Agenda, no la IA. Igual, antes de enviar fijate que sigan libres.",
      "Todavía no agenda: cuando la clienta elige un turno, pasa la charla a una persona con el servicio, el día, la hora y la profesional.",
    ],
  },
  {
    titulo: "Cuándo pasa la charla a una persona",
    puntos: [
      "Cuando la clienta elige un turno, o quiere cambiar o cancelar uno.",
      "Cuando el servicio no tiene la duración o la profesional cargadas, no hay lugar en 30 días o la fecha está a más de 90 días.",
      "Cuando hay embarazo, medicación, una enfermedad, una reacción o cualquier duda médica.",
      "Cuando hay una queja, un tema de pagos, saldos o deudas, o la clienta pide hablar con una persona.",
      "Cuando manda una foto, un audio o un archivo, que Bella no puede ver.",
      "Cuando no encuentra un dato o un servicio.",
      "Cuando escribió un horario que no figura libre en la Agenda: en ese caso no se muestra el borrador.",
    ],
  },
];

export function ComoDecideBella() {
  return (
    <details className="rounded-xl border border-surface-highest bg-surface-low p-4">
      <summary className="cursor-pointer font-medium">Cómo decide Bella</summary>
      <div className="mt-3 flex flex-col gap-3">
        {APARTADOS.map((a) => (
          <section key={a.titulo}>
            <h3 className="text-sm font-medium">{a.titulo}</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-ink-soft">
              {a.puntos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}
