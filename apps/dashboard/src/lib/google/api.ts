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
    /** Google said no: not their file, or an admin setting blocks it. */
    | 'forbidden'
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
        details?: { reason?: string }[];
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

/** Maps Google's error response to a `GoogleApiError`. */
export function toGoogleError(status: number, body: unknown): GoogleApiError {
    const error = (body as GoogleErrorBody | null)?.error;
    const reason =
        error?.errors?.[0]?.reason ?? error?.details?.[0]?.reason ?? undefined;
    const message = error?.message ?? `Google answered ${status}`;
    const options = { status, ...(reason ? { reason } : {}) };
    if (status === 401)
        return new GoogleApiError('reconnect', message, options);
    if (status === 404)
        return new GoogleApiError('not-found', message, options);
    if (status === 429 || (reason && RATE_REASONS.has(reason)))
        return new GoogleApiError('rate-limit', message, options);
    if (status === 403 && reason && SHARING_REASONS.has(reason))
        return new GoogleApiError('sharing-blocked', message, options);
    if (status === 403)
        return new GoogleApiError('forbidden', message, options);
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
        if (!response.ok) throw toGoogleError(response.status, body);
        return body as T;
    };
}

export interface ProblemCopy {
    title: string;
    body: string;
    /** Show a "Reconnect to Google" button. */
    reconnect: boolean;
}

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
                    body: 'Allow pop-ups for this site, then press Reconnect to Google.',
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
            default:
                return {
                    title: 'Reconnect to Google to keep going',
                    body: 'Google access lasts about an hour, and a reload clears it. We need your OK to reach your Drive again.',
                    reconnect: true,
                };
        }
    }
    if (error instanceof GoogleApiError) {
        const custom = error.userMessage;
        switch (error.problem) {
            case 'reconnect':
                return {
                    title: 'Reconnect to Google to keep going',
                    body: 'Google asked us to check it’s still you.',
                    reconnect: true,
                };
            case 'sharing-blocked':
                return {
                    title: 'Your Google account doesn’t allow link sharing',
                    body:
                        custom ??
                        'This is usually a setting from your organization’s Google admin. Ask them to allow sharing outside the organization, or use a personal Google account.',
                    reconnect: false,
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
