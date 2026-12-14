import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'bcryptjs'],
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
};

export default nextConfig;
