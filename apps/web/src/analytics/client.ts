'use client';

import { track } from '@vercel/analytics';
import {
  sanitizeAnalyticsProperties,
  type CorleonEventName,
  type CorleonEventProperties,
} from './events';

type ClientEventName = 'workspace_viewed' | 'ai_chat_submitted';

export function trackCorleonEvent<TEvent extends ClientEventName>(
  eventName: TEvent,
  properties: CorleonEventProperties[TEvent],
): void {
  try {
    track(eventName satisfies CorleonEventName, sanitizeAnalyticsProperties(eventName, properties));
  } catch {
    // Product analytics must never interrupt the user's workflow.
  }
}

export { getMessageLengthBucket } from './events';
