import Link from 'next/link';

import { currentBuild } from '@/lib/build-info';

/** Bottom of every page: a few quiet links, and the running commit when the build has one. */
export function SiteFooter() {
    const build = currentBuild();
    return (
        <footer className="border-t">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
                <p>gdoc.js</p>
                <nav aria-label="Footer">
                    <Link
                        href="/history"
                        className="underline underline-offset-4 hover:text-foreground"
                    >
                        History
                    </Link>
                </nav>
                {build.commit && build.commitUrl ? (
                    <p>
                        Build{' '}
                        <a
                            href={build.commitUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Build ${build.commit}`}
                            className="font-mono text-xs underline underline-offset-4 hover:text-foreground"
                        >
                            {build.commit}
                        </a>
                    </p>
                ) : null}
            </div>
        </footer>
    );
}
