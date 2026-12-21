// src/api/faqSuggestions.ts — FAQs sugeridas por Bella (API 1.76.0).
import { apiFetch } from "./client";
import type { AutomationFaq } from "./automationFaqs";

export type FaqSuggestion = {
  id: string;
  question: string;
  answer: string;
  timesAsked: number;
  lastAskedAt: string;
};

export function fetchFaqSuggestions(): Promise<FaqSuggestion[]> {
  return apiFetch("/api/crm/faq-suggestions");
}

export function addFaqSuggestion(
  id: string,
  data: { question: string; answer: string; keywords: string[] },
): Promise<AutomationFaq> {
  return apiFetch(`/api/crm/faq-suggestions/${id}/agregar`, { method: "POST", body: JSON.stringify(data) });
}

export function dismissFaqSuggestion(id: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/crm/faq-suggestions/${id}/descartar`, { method: "POST" });
}
