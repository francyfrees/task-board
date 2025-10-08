/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  trailingSlash: true,
  output: "standalone",
  experimental: {
    serverComponentsExternalPackages: ["bullmq"],
  },
};

export default nextConfig;
