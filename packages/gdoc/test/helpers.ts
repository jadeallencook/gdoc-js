import { vi } from 'vitest';

/** A fake fetch that answers gviz CSV requests from a map of tab → CSV. */
export function fakeSheets(
    tabs: Record<string, string>,
    init: { status?: number; contentType?: string } = {}
) {
    return vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
        const url = new URL(String(input));
        const tab = url.searchParams.get('sheet') ?? '';
        // Like Google: an unknown tab falls back to the first one.
        const body = tabs[tab] ?? Object.values(tabs)[0] ?? '';
        return new Response(body, {
            status: init.status ?? 200,
            headers: {
                'content-type': init.contentType ?? 'text/csv; charset=utf-8',
            },
        });
    });
}

export const failingFetch = () =>
    vi.fn(async () => {
        throw new TypeError('Failed to fetch');
    });
