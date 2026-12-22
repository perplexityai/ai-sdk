import assert from "node:assert/strict";
import { perplexityAgent } from "./index";

const apiResponse = {
  id: "resp_test",
  status: "completed",
  model: "openai/gpt-6-luna",
  output: [
    {
      type: "search_results",
      results: [
        { id: 1, title: "Node.js releases", url: "https://nodejs.org/en/about/previous-releases", snippet: "Active LTS: 26", date: "2026-10-28", last_updated: "2026-11-01", source: "web" },
        { id: 2, title: "Node.js 26", url: "https://nodejs.org/en/blog/release/v26.0.0", snippet: "Node.js 26 is out", date: null, last_updated: null, source: "web" },
      ],
    },
    {
      type: "message",
      content: [
        { type: "output_text", text: "Node.js 26 is the active LTS line. " },
        { type: "output_text", text: "[web:1]" },
      ],
    },
  ],
};

export async function testAgent() {
  const originalFetch = globalThis.fetch;
  let requestUrl: unknown;
  let requestBody: unknown;
  let status = 200;
  let body: unknown = apiResponse;
  const abortSignal = new AbortController().signal;

  globalThis.fetch = async (url, init) => {
    requestUrl = url;
    assert.equal(init?.method, "POST");
    assert.equal(init?.signal, abortSignal);
    requestBody = JSON.parse(String(init?.body));
    return new Response(status === 200 ? JSON.stringify(body) : "invalid effort", { status });
  };

  try {
    const options = { toolCallId: "test", messages: [], abortSignal };
    const result = await perplexityAgent({ apiKey: "test-api-key" }).execute!(
      { question: "Which Node.js line is LTS?" },
      options,
    );
    assert.equal(requestUrl, "https://api.perplexity.ai/v1/agent");
    assert.deepEqual(requestBody, { input: "Which Node.js line is LTS?", effort: "low" });
    assert.deepEqual(result, {
      id: "resp_test",
      status: "completed",
      model: "openai/gpt-6-luna",
      text: "Node.js 26 is the active LTS line. [web:1]",
      sources: [
        { id: 1, title: "Node.js releases", url: "https://nodejs.org/en/about/previous-releases", snippet: "Active LTS: 26", date: "2026-10-28", last_updated: "2026-11-01" },
        { id: 2, title: "Node.js 26", url: "https://nodejs.org/en/blog/release/v26.0.0", snippet: "Node.js 26 is out", date: null, last_updated: null },
      ],
    });

    await perplexityAgent({ apiKey: "test-api-key", effort: "low", model: "anthropic/claude-sonnet-5-5" }).execute!(
      { question: "q" },
      options,
    );
    assert.deepEqual(requestBody, { input: "q", effort: "low", model: "anthropic/claude-sonnet-5-5" });

    for (const effort of ["fast", "low", "medium", "high", "xhigh", "ultra", "fast@latest"] as const) {
      await perplexityAgent({ apiKey: "test-api-key", effort }).execute!({ question: "q" }, options);
      assert.deepEqual(requestBody, { input: "q", effort });
    }

    const agent = perplexityAgent({ apiKey: "test-api-key" });
    const incomplete = { ...apiResponse, status: "incomplete", incomplete_details: { reason: "max_output_tokens" } };
    const message = (text: string) => ({ type: "message", content: [{ type: "output_text", text }] });
    for (const output of [[], [message("  ")]]) {
      body = { ...incomplete, output };
      await assert.rejects(
        async () => { await agent.execute!({ question: "q" }, options); },
        /Agent response incomplete returned no text: max_output_tokens/,
      );
    }
    body = { ...incomplete, output: [message("Node.js 26 is")] };
    assert.deepEqual(await agent.execute!({ question: "q" }, options), {
      id: "resp_test",
      model: "openai/gpt-6-luna",
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
      text: "Node.js 26 is",
      sources: [],
    });

    for (const state of ["failed", "cancelled"]) {
      body = { ...apiResponse, status: state, error: { message: "Stopped for test-api-key" }, output: [] };
      await assert.rejects(
        async () => { await agent.execute!({ question: "q" }, options); },
        { message: `Failed to answer with Perplexity Agent API: Agent response ${state}: Stopped for [redacted]` },
      );
    }

    status = 400;
    await assert.rejects(
      async () => {
        await perplexityAgent({ apiKey: "test-api-key" }).execute!({ question: "q" }, options);
      },
      /Perplexity Agent API error: 400 - invalid effort/,
    );

    const originalKey = process.env.PERPLEXITY_API_KEY;
    delete process.env.PERPLEXITY_API_KEY;
    try {
      await assert.rejects(
        async () => {
          await perplexityAgent().execute!({ question: "q" }, options);
        },
        /PERPLEXITY_API_KEY is required/,
      );
    } finally {
      if (originalKey) {
        process.env.PERPLEXITY_API_KEY = originalKey;
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log("  Agent tool sends effort and model, and returns the answer text and sources");
}
