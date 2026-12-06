'use client';

import {
    ArrowRightIcon,
    FileSpreadsheetIcon,
    GlobeIcon,
    PlusIcon,
} from 'lucide-react';
import Link from 'next/link';

import { PageHeader } from '@/components/app/page-header';
import { EmptyState, LoadingBlock } from '@/components/app/states';
import { Button } from '@/components/atoms/button';
import { useQuery } from '@/hooks/use-query';
import { hostOf, plural, whenEdited } from '@/lib/format';

export function ProjectsScreen() {
    const projects = useQuery((store) => store.listProjects(), []);

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
            <PageHeader
                title="Your projects"
                description="One project for each site. Each one is a Google Sheet in your Drive."
                actions={
                    <Button asChild size="lg">
                        <Link href="/projects/new">
                            <PlusIcon aria-hidden="true" /> New project
                        </Link>
                    </Button>
                }
            />
            <div className="mt-8">
                {projects.status === 'loading' ? (
                    <LoadingBlock label="Loading your projects" />
                ) : projects.status === 'error' ? (
                    <p role="alert">
                        We couldn’t load your projects. Try reloading the page.
                    </p>
                ) : projects.data.length === 0 ? (
                    <EmptyState
                        icon={<FileSpreadsheetIcon />}
                        title="No projects yet"
                        action={
                            <Button asChild>
                                <Link href="/projects/new">
                                    Make your first project
                                </Link>
                            </Button>
                        }
                    >
                        A project holds the content for one site. We’ll make its
                        Google Sheet for you.
                    </EmptyState>
                ) : (
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {projects.data.map((project) => (
                            <li key={project.id}>
                                <Link
                                    href={`/projects/${project.id}`}
                                    className="group flex h-full flex-col rounded-2xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow] hover:border-control/60 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-lg font-semibold text-brand-strong">
                                            {project.name
                                                .slice(0, 1)
                                                .toUpperCase()}
                                        </span>
                                        <ArrowRightIcon
                                            aria-hidden="true"
                                            className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                                        />
                                    </div>
                                    <h2 className="mt-4 text-lg font-semibold">
                                        {project.name}
                                    </h2>
                                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                                        <GlobeIcon
                                            aria-hidden="true"
                                            className="size-3.5"
                                        />
                                        {project.siteUrl
                                            ? hostOf(project.siteUrl)
                                            : 'No site address yet'}
                                    </p>
                                    <p className="mt-auto pt-6 text-sm text-muted-foreground">
                                        {plural(
                                            project.typeCount,
                                            'content type'
                                        )}{' '}
                                        ·{' '}
                                        {plural(
                                            project.entryCount,
                                            'entry',
                                            'entries'
                                        )}{' '}
                                        · Edited {whenEdited(project.updatedAt)}
                                    </p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
