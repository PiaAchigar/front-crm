// Preguntas que Bella no supo contestar o que una persona le corrigió. Laura
// las revisa y las agrega a FAQs, o las descarta.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addFaqSuggestion,
  dismissFaqSuggestion,
  fetchFaqSuggestions,
  type FaqSuggestion,
} from "../../api/faqSuggestions";

const campo = "rounded border border-surface-highest bg-surface px-3 py-2 text-sm";

function FormularioDeSugerida({ s, onClose }: { s: FaqSuggestion; onClose: () => void }) {
  const qc = useQueryClient();
  const [question, setQuestion] = useState(s.question.slice(0, 255));
  const [answer, setAnswer] = useState(s.answer);
  const [keywords, setKeywords] = useState("");
  const lista = keywords.split(",").map((k) => k.trim()).filter(Boolean);
  const agregar = useMutation({
    mutationFn: () => addFaqSuggestion(s.id, { question: question.trim(), answer: answer.trim(), keywords: lista }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["faq-suggestions"] });
      qc.invalidateQueries({ queryKey: ["automation-faqs"] });
      onClose();
    },
  });
  const puede = question.trim() !== "" && answer.trim() !== "" && lista.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface-low p-6 shadow-xl">
        <h2 className="mb-1 text-xl font-semibold text-primary">Agregar a FAQs</h2>
        <p className="mb-4 text-xs text-ink-soft">
          Revisala antes de guardar: sacá nombres u otros datos personales, y escribí la respuesta como se la dirías a
          cualquier clienta.
        </p>
        <label className="mb-3 flex flex-col gap-1 text-sm">
          <span className="text-ink-soft">Pregunta</span>
          <input className={campo} maxLength={255} value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
        <label className="mb-3 flex flex-col gap-1 text-sm">
          <span className="text-ink-soft">Respuesta</span>
          <textarea className={campo} value={answer} onChange={(e) => setAnswer(e.target.value)} />
        </label>
        <label className="mb-4 flex flex-col gap-1 text-sm">
          <span className="text-ink-soft">Palabras clave (separadas por coma)</span>
          <input className={campo} placeholder="tarjeta, cuotas" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
        </label>
        {agregar.isError && <p className="mb-2 text-sm text-red-600">{(agregar.error as Error).message}</p>}
        <div className="flex justify-end gap-2">
          <button className="rounded-full px-4 py-1.5 text-sm text-ink-soft hover:bg-surface-high" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="rounded-full bg-primary px-4 py-1.5 text-sm text-white hover:bg-primary-dark disabled:opacity-50"
            disabled={!puede || agregar.isPending}
            onClick={() => agregar.mutate()}
          >
            Agregar a FAQs
          </button>
        </div>
      </div>
    </div>
  );
}

export function SugeridasPorBella() {
  const qc = useQueryClient();
  const { data: sugeridas = [] } = useQuery({ queryKey: ["faq-suggestions"], queryFn: fetchFaqSuggestions });
  const descartar = useMutation({
    mutationFn: dismissFaqSuggestion,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["faq-suggestions"] }),
  });
  const [abierta, setAbierta] = useState<FaqSuggestion | null>(null);

  if (sugeridas.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3">
      <h3 className="text-sm font-medium text-violet-900">🤖 Sugeridas por Bella</h3>
      <p className="text-xs text-ink-soft">
        Preguntas que Bella no supo contestar o que alguien le corrigió. Si las agregás, la próxima vez contesta sola.
      </p>
      {sugeridas.map((s) => (
        <div key={s.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-surface-low p-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{s.question}</p>
            <p className="text-xs text-ink-soft">{s.timesAsked === 1 ? "La preguntaron 1 vez" : `La preguntaron ${s.timesAsked} veces`}</p>
            <p className="mt-1 text-sm text-ink-soft">Respuesta que se envió: {s.answer}</p>
          </div>
          <div className="flex gap-2">
            <button
              className="rounded-full bg-primary px-3 py-1 text-sm text-white hover:bg-primary-dark"
              onClick={() => setAbierta(s)}
            >
              Agregar
            </button>
            <button
              className="rounded-full px-3 py-1 text-sm text-ink-soft hover:bg-surface-high disabled:opacity-50"
              disabled={descartar.isPending}
              onClick={() => descartar.mutate(s.id)}
            >
              Descartar
            </button>
          </div>
        </div>
      ))}
      {abierta && <FormularioDeSugerida s={abierta} onClose={() => setAbierta(null)} />}
    </section>
  );
}
