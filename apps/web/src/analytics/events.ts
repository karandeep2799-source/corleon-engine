export type AnalyticsProvider = 'openai' | 'anthropic' | 'google';
export type WorkspaceView = 'home' | 'chat' | 'agents' | 'knowledge' | 'tasks' | 'integrations' | 'activity' | 'settings';
export type MessageLengthBucket = 'short' | 'medium' | 'long';
export type DurationBucket = 'under_2s' | '2_to_10s' | 'over_10s';
export type FailureKind = 'provider' | 'timeout';

export type CorleonEventName =
  | 'workspace_viewed'
  | 'ai_chat_submitted'
  | 'ai_chat_completed'
  | 'ai_chat_failed';

export type CorleonEventProperties = {
  workspace_viewed: { view: WorkspaceView };
  ai_chat_submitted: { provider: AnalyticsProvider; message_length_bucket: MessageLengthBucket };
  ai_chat_completed: { provider: AnalyticsProvider; duration_bucket: DurationBucket };
  ai_chat_failed: { provider: AnalyticsProvider; duration_bucket: DurationBucket; failure_kind: FailureKind };
};

type AnalyticsValue = string | number | boolean | null;
export type SafeAnalyticsProperties = Record<string, AnalyticsValue>;

const ALLOWED_PROPERTIES: Record<CorleonEventName, readonly string[]> = {
  workspace_viewed: ['view'],
  ai_chat_submitted: ['provider', 'message_length_bucket'],
  ai_chat_completed: ['provider', 'duration_bucket'],
  ai_chat_failed: ['provider', 'duration_bucket', 'failure_kind'],
};

const ENUM_VALUES: Record<string, readonly string[]> = {
  view: ['home', 'chat', 'agents', 'knowledge', 'tasks', 'integrations', 'activity', 'settings'],
  provider: ['openai', 'anthropic', 'google'],
  message_length_bucket: ['short', 'medium', 'long'],
  duration_bucket: ['under_2s', '2_to_10s', 'over_10s'],
  failure_kind: ['provider', 'timeout'],
};

export function sanitizeAnalyticsProperties(
  eventName: CorleonEventName,
  properties: Record<string, unknown>,
): SafeAnalyticsProperties {
  const safe: SafeAnalyticsProperties = {};
  for (const key of ALLOWED_PROPERTIES[eventName]) {
    const value = properties[key];
    if (value === null || typeof value === 'boolean') {
      safe[key] = value;
      continue;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      safe[key] = value;
      continue;
    }
    if (typeof value === 'string') {
      const allowed = ENUM_VALUES[key];
      if (allowed && !allowed.includes(value)) continue;
      const normalized = value.trim().slice(0, 255);
      if (normalized) safe[key] = normalized;
    }
  }
  return safe;
}

export function getMessageLengthBucket(length: number): MessageLengthBucket {
  if (length < 120) return 'short';
  if (length < 1000) return 'medium';
  return 'long';
}

export function getDurationBucket(durationMs: number): DurationBucket {
  if (durationMs < 2_000) return 'under_2s';
  if (durationMs <= 10_000) return '2_to_10s';
  return 'over_10s';
}
