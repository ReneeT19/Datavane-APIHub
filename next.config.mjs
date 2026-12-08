import path from 'node:path';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1'],
  sassOptions: {
    loadPaths: [path.join(process.cwd(), 'src', 'styles')],
  },
};

export default nextConfig;
