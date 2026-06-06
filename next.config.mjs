/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Server Actions are GA in Next 14 but keep this list explicit.
    serverActions: { bodySizeLimit: '1mb' },
  },
};

export default nextConfig;
