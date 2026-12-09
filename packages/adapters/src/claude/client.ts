import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z } from 'zod';

export const CLAUDE_MODEL = 'claude-haiku-5-5';

export type StructuredRequest<S extends z.ZodType> = {
  system: string;
  user: string;
  schema: S;
  maxTokens: number;
};

export type Claude = {
  structured<S extends z.ZodType>(request: StructuredRequest<S>): Promise<z.infer<S>>;
};

export function createClaude(apiKey: string): Claude {
  const client = new Anthropic({ apiKey });
  return {
    async structured(request) {
      const message = await client.messages.parse({
        model: CLAUDE_MODEL,
        max_tokens: request.maxTokens,
        system: request.system,
        messages: [{ role: 'user', content: request.user }],
        output_config: { format: zodOutputFormat(request.schema) },
      });
      if (message.parsed_output === null || message.parsed_output === undefined) {
        throw new Error('Claude returned no structured output');
      }
      return message.parsed_output;
    },
  };
}
