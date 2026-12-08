import { currentBuild } from '@/lib/build-info';

/** Bottom of every page: a quiet line with the running commit, hidden when the build has none. */
export function SiteFooter() {
    const build = currentBuild();
    if (!build.commit || !build.commitUrl) return null;
    return (
        <footer className="border-t">
            <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
                <p>
                    gdoc.js · Build{' '}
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
            </div>
        </footer>
    );
}
