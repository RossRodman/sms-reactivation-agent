import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { describe, expect, it } from 'vitest';
import { replyWireSchema, slotWishSchema } from '@desk/core';
import { draftSchema } from './draft-outreach';

describe('schemas sent to Claude', () => {
  it('use no $defs, which the API rejects', () => {
    for (const schema of [replyWireSchema, slotWishSchema, draftSchema]) {
      expect(JSON.stringify(zodOutputFormat(schema))).not.toContain('$defs');
    }
  });
});
