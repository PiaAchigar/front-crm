import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../../api/automationFaqs";
import { FaqList } from "./FaqList";

describe("lista de FAQs", () => {
  afterEach(() => vi.restoreAllMocks());

  it("avisa que Bella lee las FAQs activas para contestar", async () => {
    vi.spyOn(api, "fetchAutomationFaqs").mockResolvedValue([]);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <FaqList canManage={false} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Bella lee las FAQs activas/)).toBeVisible();
  });
});
