import { tool } from "ai";
import { z } from "zod";
import packageJson from "../../package.json";
import type { PerplexityAgentConfig, PerplexityAgentResponse, PerplexityAgentSource } from "../types";

interface AgentApiResponse {
  id: string;
  model: string;
  status: "completed" | "incomplete" | "failed" | "cancelled" | "queued" | "in_progress";
  incomplete_details?: { reason: string } | null;
  error?: { message: string } | null;
  output: Array<{
    type: string;
    content?: Array<{ type: string; text?: string }>;
    results?: PerplexityAgentSource[];
  }>;
}

export function perplexityAgent(config: PerplexityAgentConfig = {}) {
  const {
    apiKey = process.env.PERPLEXITY_API_KEY,
    effort = "low",
    model,
  } = config;

  return tool({
    description: "Answer a question with Perplexity's Agent API. Use it for questions that need current information or a summary across sources. When the answer cites a web result, [web:1] refers to the source with id 1.",
    inputSchema: z.object({
      question: z.string().min(1).describe("The question to answer, with any context the answer needs."),
    }),
    execute: async ({ question }, { abortSignal }): Promise<PerplexityAgentResponse> => {
      if (!apiKey) {
        throw new Error("PERPLEXITY_API_KEY is required. Set it in environment variables or pass it in config.");
      }

      const requestBody: Record<string, unknown> = { input: question, effort };
      if (model !== undefined) {
        requestBody.model = model;
      }

      try {
        const response = await fetch('https://api.perplexity.ai/v1/agent', {
          method: 'POST',
          signal: abortSignal,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'X-Pplx-Integration': `perplexity-ai-sdk/${packageJson.version}`,
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Perplexity Agent API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json() as AgentApiResponse;
        if (data.status !== "completed" && data.status !== "incomplete") {
          const message = data.error?.message ?? data.incomplete_details?.reason;
          throw new Error(`Agent response ${data.status}${message ? `: ${message}` : ""}`);
        }
        const text = data.output
          .filter((item) => item.type === "message")
          .flatMap((item) => item.content ?? [])
          .filter((part) => part.type === "output_text")
          .map((part) => part.text ?? "")
          .join("");
        if (!text.trim()) {
          const reason = data.incomplete_details?.reason;
          throw new Error(`Agent response ${data.status} returned no text${reason ? `: ${reason}` : ""}`);
        }
        const sources = data.output
          .filter((item) => item.type === "search_results")
          .flatMap((item) => item.results ?? [])
          .map(({ id, title, url, snippet, date, last_updated }) => ({ id, title, url, snippet, date, last_updated }));

        return {
          id: data.id,
          model: data.model,
          status: data.status,
          ...(data.status === "incomplete" && data.incomplete_details
            ? { incomplete_details: { reason: data.incomplete_details.reason } }
            : {}),
          text,
          sources,
        };
      } catch (error) {
        if (error instanceof Error) {
          const message = error.message.split(apiKey).join("[redacted]");
          throw new Error(`Failed to answer with Perplexity Agent API: ${message}`);
        }
        throw error;
      }
    },
  });
}
