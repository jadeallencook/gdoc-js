import { safeUrl } from 'gdoc';

import {
    isImageValue,
    isLinkValue,
    type Field,
    type FieldValue,
    type ImageValue,
} from './model';

/**
 * Checks an entry before it's saved. URLs must start with http(s) or `/`
 * (and, for links, mailto, tel or `#`), and must also pass the library's
 * own `safeUrl()`, imported from the workspace, so the dashboard never
 * accepts a URL the site would refuse. Saying so here beats letting it
 * fail quietly on the site.
 */

const LINK = /^(https?:\/\/|mailto:|tel:|\/|#)/i;
const IMAGE = /^(https?:\/\/|\/)/i;

/**
 * A deploy hook must be a plain https:// address: no other scheme, and no
 * user name or password in it. Checked when it's saved and again before
 * Publish sends to it, since the saved value comes back from Drive.
 */
export function deployHookProblem(url: string): string | null {
    const value = url.trim();
    if (!value) return null;
    let parsed: URL;
    try {
        parsed = new URL(value);
    } catch {
        return 'Deploy hooks start with https://';
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname)
        return 'Deploy hooks start with https://';
    if (parsed.username || parsed.password)
        return 'Leave out any user name or password.';
    return null;
}

export function urlProblem(url: string, kind: 'href' | 'src'): string | null {
    const value = url.trim();
    if (!value) return null;
    const ok =
        (kind === 'href' ? LINK.test(value) : IMAGE.test(value)) &&
        safeUrl(value, kind) !== null;
    if (ok) return null;
    return kind === 'href'
        ? 'Start with https://, mailto:, tel: or /.'
        : 'Start with https:// or /.';
}

/** Error messages keyed by `${fieldId}` or `${fieldId}.part`. */
export function validateEntry(
    fields: Field[],
    values: Record<string, FieldValue>
): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const field of fields) {
        const value = values[field.id];
        if (field.kind === 'image') {
            const v: ImageValue = isImageValue(value)
                ? value
                : { url: '', alt: '' };
            const problem = urlProblem(v.url, 'src');
            if (problem) errors[`${field.id}.url`] = problem;
            else if (field.required && !v.url.trim())
                errors[`${field.id}.url`] =
                    `Add an image address for ${field.label}.`;
            if (v.url.trim() && !v.alt.trim() && !v.decorative)
                errors[`${field.id}.alt`] =
                    'Describe the image, or mark it as decorative.';
            continue;
        }
        if (field.kind === 'link') {
            const v = isLinkValue(value) ? value : { text: '', url: '' };
            const problem = urlProblem(v.url, 'href');
            if (problem) errors[`${field.id}.url`] = problem;
            if (field.required && !v.text.trim())
                errors[`${field.id}.text`] = `Add text for ${field.label}.`;
            if (v.text.trim() && !v.url.trim())
                errors[`${field.id}.url`] = 'Add where the link goes.';
            continue;
        }
        if (field.kind === 'boolean') continue;
        const text = typeof value === 'string' ? value.trim() : '';
        if (field.required && !text) {
            errors[field.id] = `${field.label} is required.`;
            continue;
        }
        if (field.kind === 'number' && text && Number.isNaN(Number(text)))
            errors[field.id] = 'Use a number, like 12 or 4.50.';
    }
    return errors;
}
