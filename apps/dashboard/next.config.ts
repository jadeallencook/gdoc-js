import { execSync } from 'node:child_process';

import type { NextConfig } from 'next';

import { firebaseConfig } from './src/lib/firebase-config';
import { securityHeaders } from './src/lib/security-headers';

// The commit this build came from, shown in the footer (src/lib/build-info.ts).
// Vercel sets VERCEL_GIT_COMMIT_SHA; elsewhere ask git. Empty when neither works.
function commitSha(): string {
    if (process.env.VERCEL_GIT_COMMIT_SHA)
        return process.env.VERCEL_GIT_COMMIT_SHA;
    try {
        return execSync('git rev-parse HEAD', {
            stdio: ['ignore', 'pipe', 'ignore'],
        })
            .toString()
            .trim();
    } catch {
        return '';
    }
}

const nextConfig: NextConfig = {
    // A prototype: no images from outside, no remote patterns.
    poweredByHeader: false,
    env: { NEXT_PUBLIC_COMMIT_SHA: commitSha() },
    // Security headers on every page; see src/lib/security-headers.ts.
    async headers() {
        return [
            {
                source: '/:path*',
                headers: securityHeaders({
                    authDomain: firebaseConfig.authDomain ?? '',
                    isDev: process.env.NODE_ENV === 'development',
                }),
            },
        ];
    },
};

export default nextConfig;
