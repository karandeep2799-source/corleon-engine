import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@corleon/ui', '@corleon/securities-reference'],
};

export default nextConfig;
