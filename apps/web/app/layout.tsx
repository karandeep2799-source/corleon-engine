import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Corleon Engine — AI Command Center',
  description: 'A secure AI command center for conversations, agents, knowledge, and workflows.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}<Analytics /></body></html>;
}
