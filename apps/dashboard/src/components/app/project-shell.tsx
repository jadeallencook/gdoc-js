'use client';

import { ChevronRightIcon, ExternalLinkIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { Button } from '@/components/atoms/button';
import { useQuery } from '@/hooks/use-query';
import { sheetEditUrl } from '@/lib/content/model';
import { cn } from '@/lib/utils';

import { GoogleProblem } from './google-problem';
import { ProjectContext } from './project-context';
import { PublishButton } from './publish-button';
import { LoadingBlock, NotFoundPanel } from './states';

export function ProjectShell({
    projectId,
    children,
}: {
    projectId: string;
    children: ReactNode;
}) {
    const project = useQuery(
        (store) => store.getProject(projectId),
        [projectId]
    );
    const pathname = usePathname();
    const base = `/projects/${projectId}`;

    const nav = [
        {
            href: base,
            label: 'Content',
            active: pathname === base || pathname.startsWith(`${base}/types`),
        },
        {
            href: `${base}/connect`,
            label: 'Connect your site',
            active: pathname.startsWith(`${base}/connect`),
        },
        {
            href: `${base}/settings`,
            label: 'Settings',
            active: pathname.startsWith(`${base}/settings`),
        },
    ];

    if (project.status === 'loading')
        return (
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                <LoadingBlock label="Loading your project" />
            </div>
        );

    if (project.status === 'error')
        return (
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                <GoogleProblem error={project.error} />
            </div>
        );

    if (!project.data)
        return (
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                <NotFoundPanel
                    what="project"
                    backHref="/projects"
                    backLabel="Back to your projects"
                />
            </div>
        );

    const p = project.data;

    return (
        <ProjectContext.Provider value={p}>
            <div className="border-b bg-card/60">
                <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <nav aria-label="Breadcrumb" className="min-w-0">
                            <ol className="flex min-w-0 items-center gap-1.5 text-sm">
                                <li>
                                    <Link
                                        href="/projects"
                                        className="rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                    >
                                        Projects
                                    </Link>
                                </li>
                                <li aria-hidden="true">
                                    <ChevronRightIcon className="size-3.5 text-muted-foreground" />
                                </li>
                                <li
                                    className="min-w-0 truncate font-semibold"
                                    aria-current="page"
                                >
                                    {p.name}
                                </li>
                            </ol>
                        </nav>
                        <div className="flex items-center gap-2">
                            <Button
                                asChild
                                variant="ghost"
                                className="hidden sm:inline-flex"
                            >
                                <a
                                    href={sheetEditUrl(p.sheetId)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Open in Google Sheets
                                    <span className="sr-only">
                                        {' '}
                                        (opens in a new tab)
                                    </span>{' '}
                                    <ExternalLinkIcon aria-hidden="true" />
                                </a>
                            </Button>
                            <PublishButton projectId={p.id} />
                        </div>
                    </div>
                    <nav
                        aria-label="Project"
                        className="mt-4 -mb-px overflow-x-auto"
                    >
                        <ul className="flex gap-1">
                            {nav.map((item) => (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        aria-current={
                                            item.active ? 'page' : undefined
                                        }
                                        className={cn(
                                            'inline-flex min-h-11 items-center rounded-t-md border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset',
                                            item.active
                                                ? 'border-primary text-foreground'
                                                : 'border-transparent text-muted-foreground hover:border-control/50 hover:text-foreground'
                                        )}
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </div>
            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
                {children}
            </div>
        </ProjectContext.Provider>
    );
}
