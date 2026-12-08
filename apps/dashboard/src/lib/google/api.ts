/**
 * A small client for Google's REST APIs (Drive v3 and Sheets v4) on plain
 * `fetch`. It adds the access token, retries once with a fresh token on a
 * 401, and turns Google's errors into a `GoogleApiError` with a `problem`
 * the UI can explain in plain words (`describeProblem`).
 *
 * No React or Next imports, so tests can drive it with a fake `fetch`.
 */

import { DriveTokenError } from '../session';

export type GoogleProblem =
    /** We need the person to OK Google access again (expired token, popup). */
    | 'reconnect'
    /** We have a token, but it doesn't carry `drive.file` (the box was unticked). */
    | 'missing-scope'
    /** Drive or Sheets isn't switched on in our Google Cloud project. Not the person's to fix. */
    | 'api-disabled'
    /** Google said no to one specific file: not one gdoc.js made. */
    | 'forbidden'
    /** Google said no to something else, like listing projects. */
    | 'denied'
    /** Their Workspace admin doesn't allow sharing outside the organization. */
    | 'sharing-blocked'
    /** The file is gone or in the trash. */
    | 'not-found'
    /** Too many requests in a short time. */
    | 'rate-limit'
    /** The request never reached Google. */
    | 'offline'
    /** Google had a problem on its side. */
    | 'server'
    /** The request was wrong, or a value didn't fit. */
    | 'invalid';

export class GoogleApiError extends Error {
    readonly problem: GoogleProblem;
    readonly status?: number;
    /** Google's own reason, like `publishOutNotPermitted`. */
    readonly reason?: string;
    /** Plain words for the person, when we know better than the default. */
    readonly userMessage?: string;

    constructor(
        problem: GoogleProblem,
        message: string,
        options: {
            status?: number;
            reason?: string;
            userMessage?: string;
            cause?: unknown;
        } = {}
    ) {
        super(message, { cause: options.cause });
        this.name = 'GoogleApiError';
        this.problem = problem;
        if (options.status !== undefined) this.status = options.status;
        if (options.reason !== undefined) this.reason = options.reason;
        if (options.userMessage !== undefined)
            this.userMessage = options.userMessage;
    }
}

export interface GoogleClientOptions {
    /** A Google access token with `drive.file`. Throws `DriveTokenError` if there isn't one. */
    getToken: () => Promise<string>;
    /** Drops the token, after Google answers 401. */
    forgetToken: () => void;
    fetch?: typeof fetch;
}

export interface GoogleRequest {
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    url: string;
    body?: unknown;
}

export type GoogleClient = <T>(request: GoogleRequest) => Promise<T>;

interface GoogleErrorBody {
    error?: {
        code?: number;
        message?: string;
        status?: string;
        errors?: { reason?: string }[];
        details?: { reason?: string; metadata?: Record<string, string> }[];
    };
}

const SHARING_REASONS = new Set([
    'publishOutNotPermitted',
    'shareOutNotPermitted',
    'shareInNotPermitted',
    'cannotShareTeamDriveWithNonGoogleAccounts',
]);
const RATE_REASONS = new Set([
    'rateLimitExceeded',
    'userRateLimitExceeded',
    'sharingRateLimitExceeded',
    'RATE_LIMIT_EXCEEDED',
]);

const API_DISABLED_REASONS = new Set([
    'accessNotConfigured',
    'SERVICE_DISABLED',
    'API_DISABLED',
]);
const FILE_REASONS = new Set([
    'insufficientFilePermissions',
    'appNotAuthorizedToFile',
    'forbiddenForNonFile',
]);
const SCOPE_REASONS = new Set([
    'insufficientPermissions',
    'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
]);

/** True when the URL points at one file (`/files/<id>`, `/spreadsheets/<id>`), not a list or create. */
function targetsOneFile(url: string | undefined): boolean {
    return !!url && /\/(files|spreadsheets)\/[^/?:]+/.test(url);
}

/**
 * Maps Google's error response to a `GoogleApiError`. Pass the request URL so
 * a 403 on one file can be told apart from a 403 on a list.
 */
export function toGoogleError(
    status: number,
    body: unknown,
    url?: string
): GoogleApiError {
    const error = (body as GoogleErrorBody | null)?.error;
    const reasons = [
        ...(error?.errors ?? []).map((e) => e.reason),
        ...(error?.details ?? []).map((d) => d.reason),
    ].filter((r): r is string => !!r);
    const reason = reasons[0];
    const message = error?.message ?? `Google answered ${status}`;
    const options = { status, ...(reason ? { reason } : {}) };
    if (status === 401)
        return new GoogleApiError('reconnect', message, options);
    if (status === 403 || status === 400) {
        const disabled = reasons.find((r) => API_DISABLED_REASONS.has(r));
        if (disabled)
            return new GoogleApiError('api-disabled', message, {
                ...options,
                reason: disabled,
            });
        const scope = reasons.find((r) => SCOPE_REASONS.has(r));
        if (scope || /insufficient authentication scopes/i.test(message))
            return new GoogleApiError('missing-scope', message, {
                ...options,
                reason: scope ?? 'insufficientPermissions',
            });
    }
    if (status === 404)
        return new GoogleApiError('not-found', message, options);
    if (status === 429 || (reason && RATE_REASONS.has(reason)))
        return new GoogleApiError('rate-limit', message, options);
    if (status === 403 && reason && SHARING_REASONS.has(reason))
        return new GoogleApiError('sharing-blocked', message, options);
    if (status === 403)
        return new GoogleApiError(
            targetsOneFile(url) || (reason && FILE_REASONS.has(reason))
                ? 'forbidden'
                : 'denied',
            message,
            options
        );
    if (status >= 500) return new GoogleApiError('server', message, options);
    return new GoogleApiError('invalid', message, options);
}

/** Makes the request function every Drive and Sheets call goes through. */
export function createGoogleClient(options: GoogleClientOptions): GoogleClient {
    const doFetch = options.fetch ?? ((...args) => globalThis.fetch(...args));

    async function once(request: GoogleRequest): Promise<Response> {
        const token = await options.getToken();
        const headers: Record<string, string> = {
            Authorization: `Bearer ${token}`,
        };
        if (request.body !== undefined)
            headers['Content-Type'] = 'application/json';
        try {
            return await doFetch(request.url, {
                method: request.method,
                headers,
                body:
                    request.body === undefined
                        ? undefined
                        : JSON.stringify(request.body),
            });
        } catch (cause) {
            throw new GoogleApiError(
                'offline',
                `Couldn't reach Google for ${request.method} ${request.url}`,
                { cause }
            );
        }
    }

    return async function request<T>(req: GoogleRequest): Promise<T> {
        let response = await once(req);
        if (response.status === 401) {
            options.forgetToken();
            response = await once(req);
        }
        const text = await response.text();
        let body: unknown = null;
        if (text) {
            try {
                body = JSON.parse(text);
            } catch {
                body = null;
            }
        }
        if (!response.ok) throw toGoogleError(response.status, body, req.url);
        return body as T;
    };
}

export interface ProblemCopy {
    title: string;
    body: string;
    /** Show a "Sign in again" button. */
    reconnect: boolean;
    /** The sign-in must ask for `drive.file` again (prompt=consent). */
    consent?: boolean;
    /** Not a failure: the access just timed out. Show a calm "Reconnect" prompt, not the red card. */
    calm?: boolean;
}

const RECONNECT_COPY = {
    title: 'Reconnect Google Drive',
    body: 'Google access lasts about an hour, so we need your OK to reach your Drive again. Your work is safe in your Drive.',
    reconnect: true,
    calm: true,
} satisfies ProblemCopy;

/**
 * Plain words for any error from the store. Used by toasts and inline
 * alerts, so every screen says the same thing.
 */
export function describeProblem(error: unknown): ProblemCopy {
    if (error instanceof DriveTokenError) {
        switch (error.problem) {
            case 'popup-blocked':
                return {
                    title: 'Your browser blocked the Google window',
                    body: 'Allow pop-ups for this site, then press Sign in again.',
                    reconnect: true,
                };
            case 'wrong-account':
                return {
                    title: 'That was a different Google account',
                    body: 'Reconnect with the account you signed in with, or sign out and sign in with the other one.',
                    reconnect: true,
                };
            case 'signed-out':
                return {
                    title: 'You’re signed out',
                    body: 'Sign in again to reach your Google Drive.',
                    reconnect: false,
                };
            case 'no-token':
                return {
                    title: 'Google didn’t give us access',
                    body: 'Sign in again and leave the Drive box ticked.',
                    reconnect: true,
                    consent: true,
                };
            default:
                return RECONNECT_COPY;
        }
    }
    if (error instanceof GoogleApiError) {
        const custom = error.userMessage;
        switch (error.problem) {
            case 'reconnect':
                return RECONNECT_COPY;
            case 'sharing-blocked':
                return {
                    title: 'Your Google account doesn’t allow link sharing',
                    body:
                        custom ??
                        'This is usually a setting from your organization’s Google admin. Ask them to allow sharing outside the organization, or use a personal Google account.',
                    reconnect: false,
                };
            case 'missing-scope':
                return {
                    title: 'gdoc.js needs permission to make sheets in your Drive',
                    body: 'Google signed you in without that permission. Sign in again and leave the Drive box ticked.',
                    reconnect: true,
                    consent: true,
                };
            case 'api-disabled':
                return {
                    title: 'Google Drive isn’t switched on for gdoc.js yet',
                    body: 'This one is on our side, not yours: the Google Drive and Google Sheets services aren’t enabled for the gdoc.js app. Nothing in your account is wrong. Try again after it’s fixed.',
                    reconnect: false,
                };
            case 'denied':
                return {
                    title: 'Google didn’t let us look in your Drive',
                    body:
                        custom ??
                        'Google refused the request. Try signing in again, and if it keeps happening, sign out and back in with the same Google account.',
                    reconnect: true,
                    consent: true,
                };
            case 'forbidden':
                return {
                    title: 'Google didn’t allow that',
                    body:
                        custom ??
                        'gdoc.js can only open sheets it made for you. If this sheet was made another way, open it in Google Sheets instead.',
                    reconnect: false,
                };
            case 'not-found':
                return {
                    title: 'We couldn’t find that sheet',
                    body:
                        custom ??
                        'It may have been deleted or moved to the trash in Google Drive.',
                    reconnect: false,
                };
            case 'rate-limit':
                return {
                    title: 'Google needs a short break',
                    body: 'We sent a lot of requests in a short time. Wait a minute, then try again.',
                    reconnect: false,
                };
            case 'offline':
                return {
                    title: 'We couldn’t reach Google',
                    body: 'Check your internet connection, then try again.',
                    reconnect: false,
                };
            case 'server':
                return {
                    title: 'Google had a problem',
                    body: 'It’s usually brief. Try again in a moment.',
                    reconnect: false,
                };
            default:
                return {
                    title: 'That didn’t work',
                    body:
                        custom ??
                        'Google didn’t accept the change. Try again, and if it keeps happening, open the sheet in Google Sheets to check it.',
                    reconnect: false,
                };
        }
    }
    return {
        title: 'Something went wrong',
        body: 'Try again. If it keeps happening, reload the page.',
        reconnect: false,
    };
}
