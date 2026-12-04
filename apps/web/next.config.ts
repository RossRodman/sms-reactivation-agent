import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@desk/core', '@desk/adapters'],
};

export default config;
