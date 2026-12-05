import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets every `*.module.scss` use `@use 'mixins' as *;` instead of deep relative paths.
  sassOptions: {
    includePaths: [path.join(process.cwd(), 'src', 'styles')],
  },
};

export default nextConfig;
