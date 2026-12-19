import { describe, expect, it } from 'vitest';
import {
  getDurationBucket,
  getMessageLengthBucket,
  sanitizeAnalyticsProperties,
} from './events';

describe('Corleon analytics event safeguards', () => {
  it('keeps only the allowlisted properties for an event', () => {
    expect(sanitizeAnalyticsProperties('ai_chat_submitted', {
      provider: 'openai',
      message_length_bucket: 'short',
      prompt: 'private customer information',
      access_token: 'secret',
    })).toEqual({ provider: 'openai', message_length_bucket: 'short' });
  });

  it('rejects unknown enum values and unsupported value types', () => {
    expect(sanitizeAnalyticsProperties('workspace_viewed', {
      view: 'admin-secret-page',
      nested: { customer: 'private' },
    })).toEqual({});
    expect(sanitizeAnalyticsProperties('workspace_viewed', { view: true })).toEqual({});
  });

  it('retains only valid enum values', () => {
    const result = sanitizeAnalyticsProperties('ai_chat_failed', {
      provider: 'openai',
      duration_bucket: 'over_10s',
      failure_kind: 'provider',
      extra: 'ignored',
    });
    expect(result).toEqual({
      provider: 'openai',
      duration_bucket: 'over_10s',
      failure_kind: 'provider',
    });
  });

  it('buckets message length without retaining message content', () => {
    expect(getMessageLengthBucket(20)).toBe('short');
    expect(getMessageLengthBucket(300)).toBe('medium');
    expect(getMessageLengthBucket(1500)).toBe('long');
  });

  it('buckets request duration', () => {
    expect(getDurationBucket(900)).toBe('under_2s');
    expect(getDurationBucket(5000)).toBe('2_to_10s');
    expect(getDurationBucket(11000)).toBe('over_10s');
  });
});
