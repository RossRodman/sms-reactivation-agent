import { describe, expect, it } from 'vitest';
import { classifyKeyword, resolveInboundKeyword } from './keywords';

describe('classifyKeyword', () => {
  it.each([
    ['  Stop. ', 'stop'],
    ['Info?', 'help'],
    ['please stop', null],
  ])('%j -> %s', (body, kind) => {
    expect(classifyKeyword(body)).toBe(kind);
  });

  it('lets custom lists replace the defaults', () => {
    const lists = { stop: ['ENOUGH'], start: [], help: [] };
    expect(classifyKeyword('enough', lists)).toBe('stop');
    expect(classifyKeyword('STOP', lists)).toBeNull();
  });
});

describe('resolveInboundKeyword', () => {
  it('prefers OptOutType and falls back to the body', () => {
    expect(resolveInboundKeyword({ optOutType: 'STOP', body: 'hello' })).toBe('stop');
    expect(resolveInboundKeyword({ optOutType: 'weird', body: 'help' })).toBe('help');
  });
});
