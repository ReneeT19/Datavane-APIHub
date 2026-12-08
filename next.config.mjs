import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1'],
  sassOptions: {
    includePaths: [path.join(process.cwd(), 'src', 'styles')],
  },
};

export default nextConfig;
