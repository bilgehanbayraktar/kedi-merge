import { describe, expect, it } from 'vitest';
import { resolveFinalMessage } from './finalMessage';

describe('final message', () => {
  it('prefers the build-time value', () => {
    expect(resolveFinalMessage('Gizli', 'yer tutucu')).toBe('Gizli');
  });

  it('falls back when unset or blank (a missing secret arrives as an empty string)', () => {
    expect(resolveFinalMessage(undefined, 'yer tutucu')).toBe('yer tutucu');
    expect(resolveFinalMessage('  ', 'yer tutucu')).toBe('yer tutucu');
  });
});
