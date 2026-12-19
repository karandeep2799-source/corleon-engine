import { track } from '@vercel/analytics/server';
import {
  sanitizeAnalyticsProperties,
  type CorleonEventProperties,
} from './events';

type ServerEventName = 'ai_chat_completed' | 'ai_chat_failed';

export async function trackCorleonServerEvent<TEvent extends ServerEventName>(
  eventName: TEvent,
  properties: CorleonEventProperties[TEvent],
): Promise<void> {
  try {
    await track(eventName, sanitizeAnalyticsProperties(eventName, properties));
  } catch {
    // Analytics is non-critical: never fail a business or AI request because tracking failed.
  }
}

export { getDurationBucket } from './events';
