import { describe, expect, it } from 'vitest';
import { optionsFromScript } from '../src/auto';

const script = (attrs: string) => {
    document.body.innerHTML = `<script ${attrs}></script>`;
    return document.querySelector('script');
};

describe('optionsFromScript', () => {
    it('returns null without data-sheet', () => {
        expect(optionsFromScript(null)).toBeNull();
        expect(optionsFromScript(script('data-other="x"'))).toBeNull();
        expect(optionsFromScript(script('data-sheet="  "'))).toBeNull();
    });

    it('reads the sheet alone', () => {
        expect(optionsFromScript(script('data-sheet="abc"'))).toEqual({
            sheet: 'abc',
        });
    });

    it('reads every option', () => {
        expect(
            optionsFromScript(
                script(
                    'data-sheet="abc" data-tab="home" data-cache="false" data-max-age="60" data-timeout="5000" data-announce="Updated"'
                )
            )
        ).toEqual({
            sheet: 'abc',
            tab: 'home',
            cache: false,
            maxAge: 60,
            timeout: 5000,
            announce: 'Updated',
        });
    });

    it('uses a default message for a bare data-announce', () => {
        expect(
            optionsFromScript(script('data-sheet="abc" data-announce'))
                ?.announce
        ).toBe('Content updated.');
        expect(
            optionsFromScript(script('data-sheet="abc" data-announce="false"'))
                ?.announce
        ).toBeUndefined();
    });

    it('ignores non-numeric numbers', () => {
        expect(
            optionsFromScript(script('data-sheet="abc" data-max-age="soon"'))
        ).toEqual({ sheet: 'abc' });
    });
});
