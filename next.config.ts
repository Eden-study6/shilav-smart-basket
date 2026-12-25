import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    // Product photos come only from Shilav's own folder on the Shopify CDN.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.shopify.com',
        pathname: '/s/files/1/0666/5532/2281/**',
      },
    ],
  },
};

export default nextConfig;
