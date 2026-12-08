/**
 * HTTP security headers for every dashboard page, set in `next.config.ts`.
 *
 * Two layers:
 *
 * - **Enforced now**, because they can't break sign-in: no framing
 *   (`frame-ancestors 'none'` and `X-Frame-Options: DENY`, so the sign-in
 *   page can't be clickjacked), no plugins, no `<base>` from elsewhere, no
 *   MIME sniffing, a strict referrer policy, HSTS, and no camera, mic or
 *   location.
 * - **Report-only** for the full Content Security Policy below. Browsers
 *   log what it would block in the console without blocking it. Once a
 *   preview shows a clean console through sign-in, reconnect, Publish and
 *   image previews, move it to `Content-Security-Policy` (see
 *   documentation/Security Headers.md).
 *
 * The policy allows what Firebase Auth's Google sign-in needs: its popup and
 * hidden iframe on the auth domain, Google's `apis.google.com` loader, and
 * the Identity Toolkit and Secure Token APIs. Drive and Sheets go through
 * `www.googleapis.com` and `sheets.googleapis.com`. `connect-src` also allows
 * any `https:` address because Publish POSTs to the person's own deploy hook,
 * which can be on any host. Images are any `https:` URL, since entries point
 * at pictures anywhere.
 *
 * No React or Next imports, so the tests can read it directly.
 */

export interface HeaderOptions {
    /** Firebase `authDomain`, like `gdoc-72a00.firebaseapp.com`. */
    authDomain: string;
    /** `next dev` needs `'unsafe-eval'` for React's debugging. */
    isDev?: boolean;
}

/** The hosts Google sign-in through Firebase Auth talks to. */
export const GOOGLE_SIGN_IN_HOSTS = {
    script: ['https://apis.google.com'],
    frame: ['https://accounts.google.com', 'https://apis.google.com'],
    connect: [
        'https://identitytoolkit.googleapis.com',
        'https://securetoken.googleapis.com',
        'https://www.googleapis.com',
        'https://sheets.googleapis.com',
        'https://docs.google.com',
    ],
} as const;

/** The full policy, as directive → sources. */
export function cspDirectives({
    authDomain,
    isDev = false,
}: HeaderOptions): Record<string, string[]> {
    const auth = `https://${authDomain}`;
    return {
        'default-src': ["'self'"],
        // Next inlines its bootstrap scripts; without per-request nonces
        // (which would make every page dynamic) that needs 'unsafe-inline'.
        'script-src': [
            "'self'",
            "'unsafe-inline'",
            ...(isDev ? ["'unsafe-eval'"] : []),
            ...GOOGLE_SIGN_IN_HOSTS.script,
        ],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'font-src': ["'self'", 'data:'],
        'connect-src': [
            "'self'",
            ...GOOGLE_SIGN_IN_HOSTS.connect,
            // Deploy hooks (any host) and image checks.
            'https:',
            ...(isDev ? ['ws:'] : []),
        ],
        'frame-src': [auth, ...GOOGLE_SIGN_IN_HOSTS.frame],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
        ...(isDev ? {} : { 'upgrade-insecure-requests': [] }),
    };
}

export function serializeCsp(directives: Record<string, string[]>): string {
    return Object.entries(directives)
        .map(([name, sources]) => [name, ...sources].join(' '))
        .join('; ');
}

/** Headers for `next.config.ts` `headers()`, applied to every path. */
export function securityHeaders(
    options: HeaderOptions
): { key: string; value: string }[] {
    return [
        {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
        },
        {
            key: 'Content-Security-Policy-Report-Only',
            value: serializeCsp(cspDirectives(options)),
        },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains',
        },
        {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
        },
    ];
}
