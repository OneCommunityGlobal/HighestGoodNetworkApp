import { describe, it, expect } from 'vitest';
import { toolSchema, TOOL_NAME_MAX_LENGTH } from '../AddToolForm';

const validateName = name => toolSchema.extract('name').validate(name);

describe('Add Tool name rule', () => {
  it('allows names longer than the old 15-character limit', () => {
    expect(validateName('Rotary Hammer Drill 1200W').error).toBeUndefined();
  });

  it('allows names up to the maximum length', () => {
    expect(TOOL_NAME_MAX_LENGTH).toBe(50);
    expect(validateName('a'.repeat(TOOL_NAME_MAX_LENGTH)).error).toBeUndefined();
  });

  it('rejects names over the maximum with a clear message', () => {
    const { error } = validateName('a'.repeat(TOOL_NAME_MAX_LENGTH + 1));
    expect(error.message).toBe('Tool name can be at most 50 characters.');
  });

  it('still requires at least 3 characters', () => {
    expect(validateName('ab').error).toBeDefined();
  });
});
