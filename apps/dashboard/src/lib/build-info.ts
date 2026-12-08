// Which build is running: the git commit it was built from.
// next.config.ts puts it in an env var at build time.

export const REPOSITORY_URL = 'https://github.com/jadeallencook/gdoc-js';

export interface BuildInfo {
    /** Short commit hash, or null when the build has no commit. */
    commit: string | null;
    commitUrl: string | null;
}

export function buildInfo(commitSha: string | undefined): BuildInfo {
    const sha = commitSha?.trim().toLowerCase();
    const valid = !!sha && /^[0-9a-f]{7,40}$/.test(sha);
    return {
        commit: valid ? sha.slice(0, 7) : null,
        commitUrl: valid ? `${REPOSITORY_URL}/commit/${sha}` : null,
    };
}

export const currentBuild = () => buildInfo(process.env.NEXT_PUBLIC_COMMIT_SHA);
