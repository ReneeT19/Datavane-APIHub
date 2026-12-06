import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Playwright drives the dev server through 127.0.0.1 while Next binds localhost;
  // without this Next logs a cross-origin warning on every HMR request.
  allowedDevOrigins: ['127.0.0.1'],
  // Lets every `*.module.scss` use `@use 'mixins' as *;` instead of deep relative paths.
  sassOptions: {
    includePaths: [path.join(process.cwd(), 'src', 'styles')],
  },
};

export default nextConfig;
