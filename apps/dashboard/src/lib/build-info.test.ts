import { describe, expect, it } from 'vitest';

import { buildInfo, REPOSITORY_URL } from './build-info';

describe('buildInfo', () => {
    it('shortens a full sha and links the commit', () => {
        const sha = 'A'.repeat(40).toLowerCase();
        expect(buildInfo(sha)).toEqual({
            commit: 'aaaaaaa',
            commitUrl: `${REPOSITORY_URL}/commit/${sha}`,
        });
    });

    it('is empty without a valid sha', () => {
        for (const value of [undefined, '', 'not-a-sha']) {
            expect(buildInfo(value)).toEqual({ commit: null, commitUrl: null });
        }
    });
});
