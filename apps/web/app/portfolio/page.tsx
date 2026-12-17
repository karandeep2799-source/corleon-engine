import type { Metadata } from 'next';
import PortfolioClient from './portfolio-client';
import './portfolio.css';

export const metadata: Metadata = {
  title: 'Portfolio — Corleon',
  description: 'Selected products, experiments, and systems across AI, developer intelligence, and digital commerce.',
  openGraph: {
    title: 'Portfolio — Corleon',
    description: 'A collection of products, experiments, and systems built around useful technology.',
    type: 'website',
  },
};

export default function PortfolioPage() {
  return <PortfolioClient />;
}
