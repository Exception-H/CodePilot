import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { testProviderConnection } from '../../lib/claude-client';

describe('testProviderConnection — OpenAI Responses protocol', () => {
  it('probes /v1/responses with Bearer auth instead of Anthropic /messages', async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      const result = await testProviderConnection({
        apiKey: 'test-key',
        baseUrl: 'https://luckcoding.cc',
        protocol: 'openai-responses',
        authStyle: 'api_key',
        modelName: 'gpt-test',
        providerName: 'OpenAI Responses API',
      });

      assert.equal(result.success, true);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, 'https://luckcoding.cc/v1/responses');
      assert.equal(calls[0].init?.method, 'POST');
      const headers = calls[0].init?.headers as Record<string, string>;
      assert.equal(headers.Authorization, 'Bearer test-key');
      assert.equal(headers['anthropic-version'], undefined);
      assert.match(String(calls[0].init?.body), /"store":false/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('does not append /v1 twice when baseUrl already includes it', async () => {
    const originalFetch = globalThis.fetch;
    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      await testProviderConnection({
        apiKey: 'test-key',
        baseUrl: 'https://luckcoding.cc/v1',
        protocol: 'openai-responses',
        authStyle: 'api_key',
        modelName: 'gpt-test',
      });

      assert.deepEqual(calls, ['https://luckcoding.cc/v1/responses']);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
