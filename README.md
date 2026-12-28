# Perplexity Search for the Vercel AI SDK

[![npm version](https://img.shields.io/npm/v/%40perplexity-ai%2Fai-sdk?style=for-the-badge&logo=npm&logoColor=white&color=CB3837)](https://www.npmjs.com/package/@perplexity-ai/ai-sdk)

A powerful web search tool powered by Perplexity's Search API for use with the Vercel AI SDK. Search the web for real-time information, news, research papers, and articles with advanced filtering options including domain, language, date range, and recency filters.

## Installation

```bash
pnpm install @perplexity-ai/ai-sdk
```

## Usage

```typescript
import { perplexitySearch } from "@perplexity-ai/ai-sdk";
import { generateText, gateway } from "ai";

const result = await generateText({
  model: gateway("openai/gpt-4o-mini"),
  prompt: "What are the latest AI developments? Use search to find current information.",
  tools: {
    search: perplexitySearch(),
  },
});
```

### Options

You can configure the API key for your tool. The `perplexitySearch` tool accepts an optional configuration object:

```typescript
type PerplexitySearchConfig = {
  apiKey?: string;
};
```

## Features

- **Real-time web search** using Perplexity's continuously refreshed index
- **Multi-query support** - search with multiple queries in a single request
- **Advanced filtering** - domain, language, date range, and recency filters
- **Regional search** - get geographically relevant results by country
- **Flexible content extraction** - control how much content is extracted per page
- **Type-safe** - Full TypeScript support with comprehensive type definitions

## Advanced Usage

### Regional Search

```typescript
const { text } = await generateText({
  model: openai('gpt-4o-mini'),
  prompt: 'What are the latest government policies on renewable energy in the US?',
  tools: {
    search: perplexitySearch(),
  },
});
```

The AI can use the `country` parameter to get region-specific results:

```typescript
// The AI will automatically use parameters like:
// { query: "government policies renewable energy", country: "US" }
```

### Domain Filtering

```typescript
const { text } = await generateText({
  model: openai('gpt-4o-mini'),
  prompt: 'Find recent climate change research from scientific journals only.',
  tools: {
    search: perplexitySearch(),
  },
});
```

The AI can filter to specific domains:

```typescript
// The AI might use:
// { 
//   query: "climate change research", 
//   search_domain_filter: ["nature.com", "science.org", "pnas.org"] 
// }
```

### Multi-Query Search

```typescript
const { text } = await generateText({
  model: openai('gpt-4o-mini'),
  prompt: 'Research AI safety, AGI development, and AI regulation. Use multiple searches.',
  tools: {
    search: perplexitySearch(),
  },
});
```

The AI can perform multiple searches:

```typescript
// The AI might use:
// { 
//   query: ["AI safety research", "AGI development timeline", "AI regulation 2025"] 
// }
```

## Configuration Options

The AI can use these parameters when calling the search tool:

- `query` - Search query (string or array of up to 5 strings)
- `search_type` - `"web"` (default) or `"fast"` for lower-latency, lower-cost web search
- `max_results` - Number of results (1-20, default: 10)
- `max_tokens` - Total content token limit across all results (1-1,000,000; omitted by default)
- `max_tokens_per_page` - Per-page content token limit (1-1,000,000, default: 1024)
- `country` - ISO country code for regional results (e.g., "US", "GB")
- `latitude` - Latitude of the user's location for nearby results (-90 to 90). Send it with `longitude`
- `longitude` - Longitude of the user's location (-180 to 180). Send it with `latitude`
- `search_domain_filter` - Include/exclude domains (max 20)
- `search_language_filter` - Language filtering (max 20 ISO codes)
- `search_after_date` - Results after date (MM/DD/YYYY format)
- `search_before_date` - Results before date (MM/DD/YYYY format)
- `last_updated_after_filter` - Results updated after date (MM/DD/YYYY format)
- `last_updated_before_filter` - Results updated before date (MM/DD/YYYY format)
- `search_recency_filter` - Time-based filtering ("hour", "day", "week", "month", "year")

## API Configuration

You can also pass the API key directly:

```typescript
import { perplexitySearch } from "@perplexity-ai/ai-sdk";

const search = perplexitySearch({
  apiKey: "your-api-key-here"
});
```

## Response Format

The tool returns structured search results. `date` and `last_updated` may be omitted or `null` when unavailable:

```typescript
{
  results: [
    {
      title: "Article Title",
      url: "https://example.com/article",
      snippet: "Content preview...",
      date: "2025-01-15",
      last_updated: "2025-01-20"
    }
  ],
  id: "search-request-id"
}
```

## Agent Tool

`perplexityAgent()` uses the [Agent API](https://docs.perplexity.ai/api-reference/agent-post) to answer a question. Use it when you want an answer rather than a list of search results.

```typescript
import { perplexityAgent } from "@perplexity-ai/ai-sdk";

const tools = {
  answer: perplexityAgent({ effort: "low" }),
};
```

Pass `tools` to `generateText` or `streamText`. Your model calls the tool with a single `question` string. You can set these options when you create the tool:

- `apiKey` defaults to `PERPLEXITY_API_KEY`.
- [`effort`](https://docs.perplexity.ai/docs/agent-api/effort) accepts `fast`, `low` (default), `medium`, `high`, `xhigh`, or `ultra`. You can append `@latest` or `@<version>`.
- `model` overrides the effort level's [model](https://docs.perplexity.ai/docs/agent-api/models). For example, set `model` to `"anthropic/claude-sonnet-5-5"`.

The tool returns `status`, the answer text and any web results. If `status` is `"incomplete"`, the tool returns partial text with `incomplete_details.reason` when available. The tool throws an error if the answer is empty or contains only whitespace, the request fails or the API cancels it.

A citation like `[web:1]` in `text` refers to the source with `id: 1`. If the API returns no web results, `sources` is empty.

```typescript
{
  id: "resp_...",
  status: "completed",
  model: "openai/gpt-6-luna",
  text: "Node.js 26 is the active LTS line. [web:1]",
  sources: [
    {
      id: 1,
      title: "Node.js releases",
      url: "https://nodejs.org/en/about/previous-releases",
      snippet: "Content preview...",
      date: "2026-10-28",
      last_updated: "2026-11-01"
    }
  ]
}
```

## Development

### Setup

1. Clone the repository
2. Install dependencies:

```bash
pnpm install
```

3. Create a `.env` file:

```bash
cp env.example .env
```

4. Add your Perplexity API key to `.env`

### Testing

Test your tool locally:

```bash
pnpm test
```

### Building

Build the package:

```bash
pnpm build
```

### Publishing

Before publishing, update the package name in `package.json` to your desired package name.

The package automatically builds before publishing:

```bash
pnpm publish
```

## Project Structure

```
.
├── src/
│   ├── tools/
│   │   └── perplexity-search.ts  # Perplexity search tool implementation
│   ├── types.ts                  # TypeScript type definitions
│   ├── index.ts                  # Tool exports
│   └── test.ts                   # Test script
├── dist/                         # Build output (generated)
├── package.json
├── tsconfig.json
├── env.example
├── .gitignore
└── README.md
```

## License

MIT

## Links

- [Perplexity Search API Documentation](https://docs.perplexity.ai/guides/search-quickstart)
- [Get API Key](https://www.perplexity.ai/account/api/keys)
- [Vercel AI SDK Documentation](https://ai-sdk.dev/docs/foundations/tools#using-ready-made-tool-packages)
