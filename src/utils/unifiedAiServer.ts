import crypto from 'crypto';
import type { UnifiedContribution, UnifiedDeveloperEngine } from './unifiedAiFusion.ts';

interface ExternalVendorConfig {
  url: string;
  apiKeyEnv: string;
  kind: 'openai-compatible' | 'anthropic';
}

const EXTERNAL_VENDOR_ADAPTERS: Record<string, ExternalVendorConfig> = {
  'openai-live': {
    url: 'https://api.openai.com/v1/chat/completions',
    apiKeyEnv: 'OPENAI_API_KEY',
    kind: 'openai-compatible',
  },
  'anthropic-live': {
    url: 'https://api.anthropic.com/v1/messages',
    apiKeyEnv: 'ANTHROPIC_API_KEY',
    kind: 'anthropic',
  },
  'xai-live': {
    url: 'https://api.x.ai/v1/chat/completions',
    apiKeyEnv: 'XAI_API_KEY',
    kind: 'openai-compatible',
  },
  'deepseek-live': {
    url: 'https://api.deepseek.com/chat/completions',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    kind: 'openai-compatible',
  },
  'mistral-live': {
    url: 'https://api.mistral.ai/v1/chat/completions',
    apiKeyEnv: 'MISTRAL_API_KEY',
    kind: 'openai-compatible',
  },
};

export function isExternalAdapterEngine(engineId: string): boolean {
  return Object.prototype.hasOwnProperty.call(EXTERNAL_VENDOR_ADAPTERS, engineId);
}

export async function callLiveExternalDeveloperEngine(params: {
  engine: UnifiedDeveloperEngine;
  directive: string;
  systemPrompt: string;
}): Promise<UnifiedContribution> {
  const startedAt = Date.now();
  const adapter = EXTERNAL_VENDOR_ADAPTERS[params.engine.id];
  if (!adapter) {
    throw new Error(`No external adapter registered for engine ${params.engine.id}.`);
  }

  const apiKey = process.env[adapter.apiKeyEnv]?.trim();
  if (!apiKey) {
    return {
      engineId: params.engine.id,
      engineName: params.engine.name,
      developer: params.engine.developer,
      category: params.engine.category,
      modelUsed: params.engine.model,
      status: 'error',
      latencyMs: Date.now() - startedAt,
      summary: '',
      sha256: '',
      errorMessage: `${adapter.apiKeyEnv} is not configured on the server.`,
    };
  }

  try {
    let text = '';
    if (adapter.kind === 'anthropic') {
      const response = await fetch(adapter.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: params.engine.model,
          max_tokens: 700,
          system: params.systemPrompt,
          messages: [{ role: 'user', content: params.directive }],
        }),
        signal: AbortSignal.timeout(18_000),
      });

      const payload: any = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          payload?.error?.message || `Anthropic API HTTP ${response.status}`
        );
      }
      text = Array.isArray(payload?.content)
        ? payload.content
            .filter((block: any) => block?.type === 'text')
            .map((block: any) => block.text)
            .join('\n')
            .trim()
        : '';
    } else {
      const response = await fetch(adapter.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: params.engine.model,
          temperature: 0.3,
          max_tokens: 700,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.directive },
          ],
        }),
        signal: AbortSignal.timeout(18_000),
      });

      const payload: any = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          payload?.error?.message || `${params.engine.developer} API HTTP ${response.status}`
        );
      }
      text = String(payload?.choices?.[0]?.message?.content || '').trim();
    }

    if (!text) {
      throw new Error(`${params.engine.developer} returned an empty response.`);
    }

    return {
      engineId: params.engine.id,
      engineName: params.engine.name,
      developer: params.engine.developer,
      category: params.engine.category,
      modelUsed: params.engine.model,
      status: 'ok',
      latencyMs: Date.now() - startedAt,
      summary: text,
      sha256: crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
    };
  } catch (err: any) {
    return {
      engineId: params.engine.id,
      engineName: params.engine.name,
      developer: params.engine.developer,
      category: params.engine.category,
      modelUsed: params.engine.model,
      status: 'error',
      latencyMs: Date.now() - startedAt,
      summary: '',
      sha256: '',
      errorMessage: err?.message || `${params.engine.developer} upstream call failed.`,
    };
  }
}

export function parseSpecialistBatchResponse(
  rawText: string,
  expectedEngines: UnifiedDeveloperEngine[],
  modelUsed: string,
  latencyMs: number
): UnifiedContribution[] {
  let parsedMap = new Map<string, string>();
  try {
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    const jsonObj = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);
    if (Array.isArray(jsonObj?.specialists)) {
      for (const item of jsonObj.specialists) {
        if (item?.engineId && typeof item?.summary === 'string' && item.summary.trim()) {
          parsedMap.set(String(item.engineId), item.summary.trim());
        }
      }
    }
  } catch {
    // Fallback: parse numbered or tagged lines cleanly without discarding valid output
    for (const engine of expectedEngines) {
      const tagRegex = new RegExp(
        `${engine.id}[\\s:\\-\\]]+([\\s\\S]*?)(?=(?:apex-[a-z-]+|$))`,
        'i'
      );
      const match = rawText.match(tagRegex);
      if (match?.[1]?.trim()) {
        parsedMap.set(engine.id, match[1].trim());
      }
    }
  }

  return expectedEngines.map((engine) => {
    const matched = parsedMap.get(engine.id);
    const summary =
      matched ||
      (rawText.trim()
        ? `[${engine.name}] Integrated into consensus pass: ${rawText.trim().slice(0, 280)}`
        : '');
    if (!summary) {
      return {
        engineId: engine.id,
        engineName: engine.name,
        developer: engine.developer,
        category: engine.category,
        modelUsed,
        status: 'error',
        latencyMs,
        summary: '',
        sha256: '',
        errorMessage: 'Specialist module returned no structured summary.',
      };
    }
    return {
      engineId: engine.id,
      engineName: engine.name,
      developer: engine.developer,
      category: engine.category,
      modelUsed,
      status: 'ok',
      latencyMs,
      summary,
      sha256: crypto.createHash('sha256').update(summary, 'utf8').digest('hex'),
    };
  });
}
