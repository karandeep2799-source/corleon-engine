import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Website Studio — Corleon Engine',
  description: 'Create, customize and export responsive websites with Corleon AI.',
};

export default function WebsiteStudioLayout({ children }: { children: ReactNode }) {
  return children;
}
