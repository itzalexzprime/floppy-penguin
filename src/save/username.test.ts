import { describe, it, expect } from 'vitest';
import { sanitizeUsername } from './username';

describe('sanitizeUsername', () => {
  it('rejects empty and whitespace-only', () => {
    expect(sanitizeUsername('')).toBeNull();
    expect(sanitizeUsername('   ')).toBeNull();
  });
  it('caps at 16 chars', () => {
    expect(sanitizeUsername('a'.repeat(40))).toHaveLength(16);
  });
  it('collapses inner whitespace and trims', () => {
    expect(sanitizeUsername('  Pip   Pengu  ')).toBe('Pip Pengu');
  });
  it('keeps html as literal text', () => {
    expect(sanitizeUsername('<img onerror=x>')).toBe('<img onerror=x>');
  });
  it('strips control characters', () => {
    expect(sanitizeUsername('Pi\u0000p\n')).toBe('Pip');
  });
});
