import { describe, expect, it } from 'vitest';

import { firebaseConfig } from './firebase-config';
import {
    cspDirectives,
    securityHeaders,
    serializeCsp,
} from './security-headers';

const options = { authDomain: firebaseConfig.authDomain ?? '' };
const header = (key: string) =>
    securityHeaders(options).find((h) => h.key === key)?.value ?? '';

/** Whether a CSP source list allows a URL (enough of CSP matching for these tests). */
function allows(sources: string[], url: string): boolean {
    const { origin, protocol } = new URL(url);
    return sources.some((s) => s === origin || s === protocol);
}

describe('security headers', () => {
    it('forbids framing, so the sign-in page cannot be clickjacked', () => {
        expect(header('X-Frame-Options')).toBe('DENY');
        expect(header('Content-Security-Policy')).toContain(
            "frame-ancestors 'none'"
        );
    });

    it('sets nosniff, a referrer policy, HSTS and a permissions policy', () => {
        expect(header('X-Content-Type-Options')).toBe('nosniff');
        expect(header('Referrer-Policy')).toBe(
            'strict-origin-when-cross-origin'
        );
        expect(header('Strict-Transport-Security')).toMatch(/max-age=\d{8}/);
        expect(header('Permissions-Policy')).toContain('camera=()');
    });

    it('keeps the full policy report-only for now', () => {
        expect(header('Content-Security-Policy-Report-Only')).toBe(
            serializeCsp(cspDirectives(options))
        );
        expect(header('Content-Security-Policy')).not.toContain('script-src');
    });

    describe('the full policy still allows Google sign-in and Drive', () => {
        const csp = cspDirectives(options);

        it.each([
            ['script-src', 'https://apis.google.com/js/api.js'],
            [
                'frame-src',
                `https://${firebaseConfig.authDomain}/__/auth/iframe`,
            ],
            [
                'frame-src',
                `https://${firebaseConfig.authDomain}/__/auth/handler`,
            ],
            ['frame-src', 'https://accounts.google.com/o/oauth2/auth'],
            [
                'connect-src',
                'https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp',
            ],
            ['connect-src', 'https://securetoken.googleapis.com/v1/token'],
            ['connect-src', 'https://www.googleapis.com/drive/v3/files'],
            ['connect-src', 'https://sheets.googleapis.com/v4/spreadsheets/x'],
            ['connect-src', 'https://docs.google.com/spreadsheets/d/x/gviz/tq'],
            [
                'connect-src',
                'https://api.vercel.com/v1/integrations/deploy/prj/x',
            ],
            ['connect-src', 'https://api.netlify.com/build_hooks/x'],
            ['img-src', 'https://lh3.googleusercontent.com/a/photo'],
        ])('%s allows %s', (directive, url) => {
            expect(allows(csp[directive] ?? [], url)).toBe(true);
        });

        it('allows inline scripts (Next bootstrap) but not eval in production', () => {
            expect(csp['script-src']).toContain("'unsafe-inline'");
            expect(csp['script-src']).not.toContain("'unsafe-eval'");
            expect(
                cspDirectives({ ...options, isDev: true })['script-src']
            ).toContain("'unsafe-eval'");
        });

        it('blocks plugins, foreign base URLs and plain http connections', () => {
            expect(csp['object-src']).toEqual(["'none'"]);
            expect(csp['base-uri']).toEqual(["'self'"]);
            expect(
                allows(csp['connect-src'] ?? [], 'http://evil.example')
            ).toBe(false);
        });
    });
});
