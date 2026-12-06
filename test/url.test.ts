import { describe, expect, it } from 'vitest';
import { safeUrl } from '../src/url';

describe('safeUrl', () => {
    it.each([
        'https://example.com/a?b=c#d',
        'http://example.com',
        'HTTPS://EXAMPLE.COM',
        'mailto:hi@example.com',
        'tel:+15555550100',
        '/about',
        'about.html',
        './a/b',
        '../up',
        '#section',
        '?q=1',
        '//cdn.example.com/x.png',
        'docs/a:b.html',
    ])('allows %s', (url) => {
        expect(safeUrl(url, 'href')).toBe(url);
        expect(safeUrl(url, 'src')).toBe(url);
    });

    it('trims surrounding whitespace', () => {
        expect(safeUrl('  https://example.com  ', 'href')).toBe(
            'https://example.com'
        );
    });

    it.each([
        'javascript:alert(1)',
        'JavaScript:alert(1)',
        ' javascript:alert(1)',
        'java\tscript:alert(1)',
        'java\nscript:alert(1)',
        '\u0001javascript:alert(1)',
        'vbscript:msgbox(1)',
        'data:text/html,<script>alert(1)</script>',
        'data:image/png;base64,iVBORw0KGgo=',
        'file:///etc/passwd',
        'blob:https://example.com/uuid',
        'unknown-scheme:thing',
    ])('refuses %j for href', (url) => {
        expect(safeUrl(url, 'href')).toBeNull();
    });

    it('allows raster data:image URLs for src only', () => {
        const png = 'data:image/png;base64,iVBORw0KGgo=';
        expect(safeUrl(png, 'src')).toBe(png);
        expect(safeUrl('data:image/jpeg;base64,/9j/', 'src')).not.toBeNull();
        expect(safeUrl('data:image/webp,xyz', 'src')).not.toBeNull();
    });

    it('refuses SVG and non-image data URLs for src', () => {
        expect(
            safeUrl('data:image/svg+xml,<svg onload=alert(1)>', 'src')
        ).toBeNull();
        expect(safeUrl('data:text/html,hi', 'src')).toBeNull();
        expect(safeUrl('javascript:alert(1)', 'src')).toBeNull();
    });

    it('refuses empty values', () => {
        expect(safeUrl('', 'href')).toBeNull();
        expect(safeUrl('   ', 'src')).toBeNull();
    });
});
