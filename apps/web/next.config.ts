import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

const rootEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  transpilePackages: ['@desk/core', '@desk/adapters', '@desk/ui'],
  experimental: {
    serverActions: { bodySizeLimit: '5mb' },
  },
};

export default config;
