'use client';

import {
    ArrowDownIcon,
    CheckIcon,
    FileSpreadsheetIcon,
    GlobeIcon,
    RocketIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * The sign-in page's picture, told as a looping story: a blog post is typed
 * into a form, saved to a Google Sheet in your Drive, a deploy hook rebuilds
 * the site, and the new post slides in on top of the blog.
 *
 * CSS transitions and a small phase machine only. It pauses offscreen and in
 * a hidden tab, and with reduced motion it shows the finished state. One image
 * for screen readers; every part is hidden from them.
 */

type Example = {
    date: string;
    title: string;
    summary: string;
    thumb: string;
};

const EXAMPLES: Example[] = [
    {
        date: 'Dec 9, 2026',
        title: 'Notes from a week of shipping',
        summary: 'What worked, what broke, and what I will cut next.',
        thumb: 'from-[oklch(0.82_0.08_75)] to-[oklch(0.62_0.1_40)]',
    },
    {
        date: 'Dec 14, 2026',
        title: 'Why my blog is a spreadsheet',
        summary: 'Rows I can edit from my phone, and no database to babysit.',
        thumb: 'from-[oklch(0.82_0.09_158)] to-[oklch(0.55_0.09_190)]',
    },
    {
        date: 'Dec 19, 2026',
        title: 'Three small accessibility wins',
        summary: 'Fixes that took an hour each and helped every visitor.',
        thumb: 'from-[oklch(0.8_0.08_270)] to-[oklch(0.58_0.12_300)]',
    },
];

const OLDER: Omit<Example, 'thumb'>[] = [
    {
        date: 'Dec 5, 2026',
        title: 'Your content, your Google account',
        summary: 'Why I brought gdoc.js back.',
    },
    {
        date: 'Nov 21, 2026',
        title: 'Moving off a hosted CMS',
        summary: 'What I kept, what I dropped, and what it cost.',
    },
    {
        date: 'Nov 2, 2026',
        title: 'Keeping a small site fast',
        summary: 'A short list of habits that add up.',
    },
];

type Phase =
    'title' | 'summary' | 'saving' | 'saved' | 'building' | 'live' | 'leave';
type State = { ex: number; phase: Phase; n: number };

const FINAL: State = { ex: 0, phase: 'live', n: 999 };
const START: State = { ex: 0, phase: 'title', n: 0 };
const TYPE_MS = 48;
const ROW = 'h-20';

const ORDER: Phase[] = [
    'title',
    'summary',
    'saving',
    'saved',
    'building',
    'live',
    'leave',
];
const after = (phase: Phase, from: Phase) =>
    ORDER.indexOf(phase) >= ORDER.indexOf(from);

const HOLD_MS: Record<Exclude<Phase, 'title' | 'summary'>, number> = {
    saving: 1000,
    saved: 1500,
    building: 2600,
    live: 4200,
    leave: 900,
};

function next(s: State): State {
    const ex = EXAMPLES[s.ex];
    if (s.phase === 'title') {
        return s.n < ex.title.length
            ? { ...s, n: s.n + 1 }
            : { ...s, phase: 'summary', n: 0 };
    }
    if (s.phase === 'summary') {
        return s.n < ex.summary.length
            ? { ...s, n: s.n + 1 }
            : { ...s, phase: 'saving', n: 0 };
    }
    if (s.phase === 'leave') {
        return { ...START, ex: (s.ex + 1) % EXAMPLES.length };
    }
    return { ...s, phase: ORDER[ORDER.indexOf(s.phase) + 1] };
}

function delay(s: State) {
    if (s.phase === 'title' || s.phase === 'summary') {
        const text = EXAMPLES[s.ex][s.phase];
        // A beat before typing starts and after the last letter.
        if (s.n === 0 && s.phase === 'title') return 700;
        if (s.n >= text.length) return 500;
        return TYPE_MS + ((s.n * 37) % 5) * 9;
    }
    return HOLD_MS[s.phase];
}

const EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

function Caret({ show }: { show: boolean }) {
    return (
        <span
            className={cn(
                'ml-px inline-block h-[1.1em] w-px translate-y-[0.15em] bg-foreground',
                show ? 'animate-[art-caret_1s_steps(1)_infinite]' : 'hidden'
            )}
        />
    );
}

function Arrow({ lit }: { lit: boolean }) {
    return (
        <ArrowDownIcon
            className={cn(
                'mx-auto size-5 transition-colors duration-500',
                lit ? 'text-brand-strong' : 'text-muted-foreground/60'
            )}
        />
    );
}

export function HowItWorksArt() {
    const ref = useRef<HTMLDivElement>(null);
    const [raw, setState] = useState<State>(START);
    const [inView, setInView] = useState(false);
    const [tabVisible, setTabVisible] = useState(true);
    const [reduced, setReduced] = useState(true);

    useEffect(() => {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => setReduced(mq.matches);
        sync();
        mq.addEventListener('change', sync);
        const vis = () => setTabVisible(document.visibilityState === 'visible');
        vis();
        document.addEventListener('visibilitychange', vis);
        const io = new IntersectionObserver(
            ([entry]) => setInView(entry.isIntersecting),
            { threshold: 0.2 }
        );
        if (ref.current) io.observe(ref.current);
        return () => {
            mq.removeEventListener('change', sync);
            document.removeEventListener('visibilitychange', vis);
            io.disconnect();
        };
    }, []);

    const active = inView && tabVisible && !reduced;

    // With reduced motion the finished state is shown and nothing advances.
    const state = reduced ? FINAL : raw;

    useEffect(() => {
        if (!active) return;
        const id = window.setTimeout(
            () => setState((s) => next(s)),
            delay(raw)
        );
        return () => window.clearTimeout(id);
    }, [active, raw]);

    const { phase } = state;
    const ex = EXAMPLES[state.ex];
    const title = ex.title.slice(0, phase === 'title' ? state.n : undefined);
    const summary =
        phase === 'title'
            ? ''
            : ex.summary.slice(0, phase === 'summary' ? state.n : undefined);
    const typing = phase === 'title' || phase === 'summary';
    const saved = after(phase, 'saved');
    const building = phase === 'building';
    const deployed = phase === 'live';
    const live = phase === 'live';

    return (
        <div
            ref={ref}
            role="img"
            aria-label="A form for a blog post saves to a Google Sheet in your Drive. Publishing calls a deploy hook, Vercel rebuilds your site, and the new post appears at the top of your blog."
            className="relative mx-auto w-full max-w-md lg:max-w-none"
        >
            <div
                aria-hidden="true"
                className="grid grid-cols-[minmax(0,1fr)] gap-2"
            >
                <div className="rounded-2xl border bg-card p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">Blog posts</p>
                        <span
                            className={cn(
                                'min-w-[4.5rem] rounded-full px-2 py-0.5 text-center text-xs font-medium transition-colors duration-500',
                                saved || phase === 'saved'
                                    ? 'bg-brand-soft text-brand-strong'
                                    : 'bg-muted text-muted-foreground'
                            )}
                        >
                            {typing
                                ? 'Draft'
                                : phase === 'saving'
                                  ? 'Saving…'
                                  : 'Saved'}
                        </span>
                    </div>
                    <div className="mt-4 space-y-3">
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Title
                            </p>
                            <div className="mt-1 h-10 overflow-hidden rounded-lg border border-control/60 px-3 py-2 text-sm whitespace-nowrap">
                                {title || (
                                    <span className="text-muted-foreground">
                                        Add a title
                                    </span>
                                )}
                                <Caret show={phase === 'title'} />
                            </div>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Summary
                            </p>
                            <div className="mt-1 h-[4.75rem] overflow-hidden rounded-lg border border-control/60 px-3 py-2 text-sm">
                                {summary || (
                                    <span className="text-muted-foreground">
                                        Add a short summary
                                    </span>
                                )}
                                <Caret show={phase === 'summary'} />
                            </div>
                        </div>
                    </div>
                </div>
                <Arrow lit={phase === 'saving' || phase === 'saved'} />
                <div
                    className={cn(
                        'flex items-center gap-3 rounded-2xl border bg-card px-5 py-4 shadow-sm transition-[box-shadow,border-color] duration-700',
                        phase === 'saved'
                            ? 'border-brand-strong/50 shadow-[0_0_0_4px_var(--brand-soft)]'
                            : ''
                    )}
                >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                        <FileSpreadsheetIcon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                            Jade’s site
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                            Google Sheet · in your Drive
                        </p>
                    </div>
                    <span
                        className={cn(
                            'inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong transition duration-500',
                            EASE,
                            saved && phase !== 'leave'
                                ? 'translate-x-0 opacity-100'
                                : 'translate-x-2 opacity-0'
                        )}
                    >
                        <CheckIcon className="size-3" /> New row
                    </span>
                </div>
                <Arrow lit={building} />
                <div className="rounded-2xl border bg-card px-5 py-4 shadow-sm">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                            <RocketIcon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm leading-snug font-medium">
                                Publish → Deploy hook → Vercel rebuild
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                                Rebuilds your site with the new row
                            </p>
                        </div>
                        <span
                            className={cn(
                                'min-w-[5.25rem] shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-medium transition-colors duration-500',
                                deployed
                                    ? 'bg-brand-soft text-brand-strong'
                                    : 'bg-muted text-muted-foreground'
                            )}
                        >
                            {building
                                ? 'Rebuilding…'
                                : deployed
                                  ? 'Live'
                                  : 'Ready'}
                        </span>
                    </div>
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
                        <div
                            className={cn(
                                'h-full origin-left rounded-full bg-brand-strong',
                                building
                                    ? 'w-full transition-[width] duration-[2400ms] ease-[cubic-bezier(0.4,0,0.2,1)]'
                                    : 'transition-[width] duration-500',
                                building || deployed ? 'w-full' : 'w-0'
                            )}
                        />
                    </div>
                </div>
                <Arrow lit={deployed} />
                <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <div className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2 text-xs text-muted-foreground">
                        <GlobeIcon className="size-3.5" />{' '}
                        jadeallencook.com/blog
                    </div>
                    <div className="h-60 overflow-hidden">
                        <ul
                            className={cn(
                                'transition-transform duration-700',
                                EASE,
                                live ? 'translate-y-0' : '-translate-y-20'
                            )}
                        >
                            <li
                                className={cn(
                                    ROW,
                                    'grid grid-cols-[3.5rem_1fr] items-center gap-4 border-b px-5 transition-opacity duration-700',
                                    live ? 'opacity-100 delay-150' : 'opacity-0'
                                )}
                            >
                                <Post post={ex} thumb={ex.thumb} />
                            </li>
                            {OLDER.map((p, i) => (
                                <li
                                    key={p.title}
                                    className={cn(
                                        ROW,
                                        'grid grid-cols-[3.5rem_1fr] items-center gap-4 border-b px-5 last:border-b-0'
                                    )}
                                >
                                    <Post
                                        post={p}
                                        thumb={
                                            [
                                                'from-[oklch(0.85_0.04_75)] to-[oklch(0.7_0.06_60)]',
                                                'from-[oklch(0.86_0.03_158)] to-[oklch(0.72_0.05_170)]',
                                                'from-[oklch(0.86_0.03_270)] to-[oklch(0.72_0.05_280)]',
                                            ][i]
                                        }
                                    />
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Post({
    post,
    thumb,
}: {
    post: Omit<Example, 'thumb'>;
    thumb: string;
}) {
    return (
        <>
            <div
                className={cn(
                    'aspect-square rounded-lg bg-linear-to-br',
                    thumb
                )}
            />
            <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{post.date}</p>
                <p className="truncate leading-snug font-semibold">
                    {post.title}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                    {post.summary}
                </p>
            </div>
        </>
    );
}
