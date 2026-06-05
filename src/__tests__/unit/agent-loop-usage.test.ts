import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { accumulateStepUsage } from '../../lib/agent-loop';
import type { TokenUsage } from '../../types';

describe('agent-loop usage accounting', () => {
  it('maps ai-sdk cache token details into CodePilot token_usage fields', () => {
    const total: TokenUsage = { input_tokens: 0, output_tokens: 0 };

    accumulateStepUsage(total, {
      inputTokens: 100,
      outputTokens: 20,
      inputTokenDetails: {
        cacheReadTokens: 40,
        cacheWriteTokens: 10,
      },
    });

    assert.deepEqual(total, {
      input_tokens: 100,
      output_tokens: 20,
      cache_read_input_tokens: 40,
      cache_creation_input_tokens: 10,
    });
  });

  it('does not invent cache fields when upstream usage omits them', () => {
    const total: TokenUsage = { input_tokens: 0, output_tokens: 0 };

    accumulateStepUsage(total, {
      inputTokens: 12,
      outputTokens: 6,
    });

    assert.deepEqual(total, {
      input_tokens: 12,
      output_tokens: 6,
    });
  });
});
