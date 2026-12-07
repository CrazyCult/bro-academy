import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

/**
 * Export statique : le site n'a besoin d'aucun serveur (Partie A §11, §17).
 * Les redirections (/ → /fr) sont dans vercel.json et dans app/page.tsx.
 */
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  pageExtensions: ['ts', 'tsx', 'mdx'],
  images: { unoptimized: true },
  reactStrictMode: true,
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ['remark-gfm'],
  },
});

export default withMDX(nextConfig);
