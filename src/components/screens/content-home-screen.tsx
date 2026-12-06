'use client';

import { LayersIcon, PlusIcon, SlidersHorizontalIcon } from 'lucide-react';
import Link from 'next/link';

import { FieldKindIcon } from '@/components/app/field-kind-icon';
import { PageHeader } from '@/components/app/page-header';
import { useProject } from '@/components/app/project-context';
import { EmptyState } from '@/components/app/states';
import { MODE_LABELS, TypeIcon } from '@/components/app/type-icon';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { useQuery } from '@/hooks/use-query';
import { plural, whenEdited } from '@/lib/format';

export function ContentHomeScreen() {
    const project = useProject();
    const counts = useQuery(
        async (store) => {
            const lists = await Promise.all(
                project.types.map((t) => store.listEntries(project.id, t.id))
            );
            return Object.fromEntries(
                project.types.map((t, i) => {
                    const list = lists[i] ?? [];
                    const latest = list
                        .map((e) => e.updatedAt)
                        .sort()
                        .at(-1);
                    return [t.id, { count: list.length, latest }];
                })
            );
        },
        [project]
    );

    const base = `/projects/${project.id}`;

    return (
        <>
            <PageHeader
                title="Content"
                description="Each content type is a place for one kind of content, like your homepage or your blog posts."
                actions={
                    <Button asChild>
                        <Link href={`${base}/types/new`}>
                            <PlusIcon aria-hidden="true" /> New content type
                        </Link>
                    </Button>
                }
            />
            <div className="mt-8">
                {project.types.length === 0 ? (
                    <EmptyState
                        icon={<LayersIcon />}
                        title="Nothing here yet"
                        action={
                            <Button asChild>
                                <Link href={`${base}/types/new`}>
                                    Make a content type
                                </Link>
                            </Button>
                        }
                    >
                        Start with what your site shows: a homepage, a list of
                        events, your team.
                    </EmptyState>
                ) : (
                    <ul className="grid gap-4 md:grid-cols-2">
                        {project.types.map((type) => {
                            const info =
                                counts.status === 'ready'
                                    ? counts.data[type.id]
                                    : undefined;
                            const href = `${base}/types/${type.id}`;
                            return (
                                <li
                                    key={type.id}
                                    className="relative flex flex-col rounded-2xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow] has-[a.card-link:hover]:border-control/60 has-[a.card-link:hover]:shadow-sm sm:p-6"
                                >
                                    <div className="flex items-start gap-4">
                                        <TypeIcon mode={type.mode} />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="text-lg font-semibold">
                                                    <Link
                                                        href={href}
                                                        className="card-link rounded-sm after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring"
                                                    >
                                                        {type.label}
                                                    </Link>
                                                </h2>
                                                <Badge variant="secondary">
                                                    {MODE_LABELS[type.mode]}
                                                </Badge>
                                            </div>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {info === undefined
                                                    ? ' '
                                                    : type.mode === 'single'
                                                      ? info.latest
                                                          ? `Edited ${whenEdited(info.latest)}`
                                                          : 'Not filled in yet'
                                                      : `${plural(info.count, 'entry', 'entries')}${info.latest ? ` · Edited ${whenEdited(info.latest)}` : ''}`}
                                            </p>
                                        </div>
                                    </div>
                                    <ul
                                        aria-label={`${type.label} fields`}
                                        className="mt-5 mb-5 flex flex-wrap gap-1.5"
                                    >
                                        {type.fields
                                            .slice(0, 5)
                                            .map((field) => (
                                                <li
                                                    key={field.id}
                                                    className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"
                                                >
                                                    <FieldKindIcon
                                                        kind={field.kind}
                                                        className="size-3.5"
                                                    />
                                                    {field.label}
                                                </li>
                                            ))}
                                        {type.fields.length > 5 ? (
                                            <li className="rounded-full px-1.5 py-1 text-xs text-muted-foreground">
                                                and {type.fields.length - 5}{' '}
                                                more
                                            </li>
                                        ) : null}
                                    </ul>
                                    <div className="relative mt-auto flex flex-wrap gap-2 border-t pt-4">
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="secondary"
                                        >
                                            <Link href={href}>
                                                {type.mode === 'single'
                                                    ? `Edit ${type.label.toLowerCase()}`
                                                    : `Open ${type.label.toLowerCase()}`}
                                            </Link>
                                        </Button>
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="ghost"
                                        >
                                            <Link href={`${href}/fields`}>
                                                <SlidersHorizontalIcon aria-hidden="true" />{' '}
                                                Fields
                                                <span className="sr-only">
                                                    {' '}
                                                    for {type.label}
                                                </span>
                                            </Link>
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </>
    );
}
