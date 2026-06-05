/**
 * Regression: a provider form's role_models_json.default is a user-saved
 * routing choice. It must stay visible in the chat picker even when model
 * discovery also produced a disabled system-managed row for the same id.
 */
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  createProvider,
  deleteProvider,
  getDb,
  upsertProviderModel,
} from '@/lib/db';
import { GET } from '@/app/api/providers/models/route';

const createdProviderIds: string[] = [];

function cleanupProviders() {
  const db = getDb();
  for (const providerId of createdProviderIds.splice(0)) {
    db.prepare('DELETE FROM provider_models WHERE provider_id = ?').run(providerId);
    deleteProvider(providerId);
  }
}

function createResponsesProvider(modelId: string) {
  const provider = createProvider({
    name: `__test_openai_responses_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    provider_type: 'openai-responses',
    protocol: 'openai-responses',
    base_url: 'https://luckcoding.cc',
    api_key: 'test-key',
    role_models_json: JSON.stringify({ default: modelId }),
  });
  createdProviderIds.push(provider.id);
  return provider;
}

async function fetchGroup(providerId: string, runtime: string) {
  const res = await GET(new NextRequest(`http://test.local/api/providers/models?runtime=${runtime}`));
  const data = (await res.json()) as {
    groups: Array<{
      provider_id: string;
      models: Array<{ value: string; supportedRuntimes?: string[] }>;
    }>;
  };
  return data.groups.find(g => g.provider_id === providerId);
}

afterEach(() => {
  cleanupProviders();
});

describe('/api/providers/models — role default visibility', () => {
  it('surfaces a role default that only has a system-managed discovered hidden row', async () => {
    const provider = createResponsesProvider('gpt-5.5');
    upsertProviderModel({
      provider_id: provider.id,
      model_id: 'gpt-5.5',
      display_name: 'GPT-5.5',
      enabled: 0,
      source: 'api',
      enable_source: 'discovered',
      user_edited: 0,
    });

    for (const runtime of ['codepilot_runtime', 'codex_runtime']) {
      const group = await fetchGroup(provider.id, runtime);
      assert.ok(group, `provider should be visible under ${runtime}`);
      const model = group.models.find(m => m.value === 'gpt-5.5');
      assert.ok(model, `role default model should be visible under ${runtime}`);
      assert.ok(model.supportedRuntimes?.includes(runtime), `model should support ${runtime}`);
    }
  });

  it('still hides a role default when the user manually hid that model', async () => {
    const provider = createResponsesProvider('hidden-role-model');
    upsertProviderModel({
      provider_id: provider.id,
      model_id: 'hidden-role-model',
      display_name: 'Hidden role model',
      enabled: 0,
      source: 'api',
      enable_source: 'manual_hidden',
      user_edited: 1,
    });

    const group = await fetchGroup(provider.id, 'codepilot_runtime');
    assert.equal(
      group?.models.some(m => m.value === 'hidden-role-model') ?? false,
      false,
      'manual_hidden role default must stay out of the picker',
    );
  });
});
