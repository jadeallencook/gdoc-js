import { ArrowDownIcon, FileSpreadsheetIcon, GlobeIcon } from 'lucide-react';

/**
 * The sign-in page's picture: a form, the Google Sheet it saves to, and the
 * site that reads it. One image for screen readers; the parts are hidden.
 */
export function HowItWorksArt() {
    return (
        <div
            role="img"
            aria-label="A form for a blog post saves to a Google Sheet in your Drive, and your website shows the post."
            className="relative mx-auto w-full max-w-md lg:max-w-none"
        >
            <div aria-hidden="true" className="grid gap-3">
                <div className="rounded-2xl border bg-card p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">Blog posts</p>
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-strong">
                            Saved
                        </span>
                    </div>
                    <div className="mt-4 space-y-3">
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Title
                            </p>
                            <div className="mt-1 rounded-lg border border-control/60 px-3 py-2 text-sm">
                                Your content, your Google account
                            </div>
                        </div>
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Summary
                            </p>
                            <div className="mt-1 h-14 rounded-lg border border-control/60 px-3 py-2 text-sm text-muted-foreground">
                                Why I brought gdoc.js back…
                            </div>
                        </div>
                    </div>
                </div>
                <ArrowDownIcon className="mx-auto size-5 text-muted-foreground" />
                <div className="flex items-center gap-3 rounded-2xl border bg-card px-5 py-4 shadow-sm">
                    <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                        <FileSpreadsheetIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                            Jade’s site
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Google Sheet · in your Drive
                        </p>
                    </div>
                </div>
                <ArrowDownIcon className="mx-auto size-5 text-muted-foreground" />
                <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                    <div className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2 text-xs text-muted-foreground">
                        <GlobeIcon className="size-3.5" />{' '}
                        jadeallencook.com/blog
                    </div>
                    <div className="grid grid-cols-[5rem_1fr] gap-4 p-5">
                        <div className="aspect-square rounded-lg bg-linear-to-br from-[oklch(0.82_0.08_75)] to-[oklch(0.62_0.1_40)]" />
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Dec 5, 2026
                            </p>
                            <p className="mt-1 leading-snug font-semibold">
                                Your content, your Google account
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Why I brought gdoc.js back…
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
