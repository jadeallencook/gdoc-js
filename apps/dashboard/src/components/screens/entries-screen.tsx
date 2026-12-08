'use client';

import {
    ArrowDownIcon,
    ArrowLeftIcon,
    ArrowUpIcon,
    ImageIcon,
    PlusIcon,
    SlidersHorizontalIcon,
    Trash2Icon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';

import { GoogleProblem, toastProblem } from '@/components/app/google-problem';
import { PageHeader } from '@/components/app/page-header';
import { useProject } from '@/components/app/project-context';
import { EmptyState, LoadingBlock } from '@/components/app/states';
import { useStore } from '@/components/app/store-provider';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/atoms/alert-dialog';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { useQuery } from '@/hooks/use-query';
import {
    entryTitle,
    isImageValue,
    type ContentType,
    type Entry,
} from '@/lib/content/model';
import { formatDate, plural, whenEdited } from '@/lib/format';

function entryMeta(type: ContentType, entry: Entry): string[] {
    const parts: string[] = [];
    for (const field of type.fields) {
        const value = entry.values[field.id];
        if (typeof value !== 'string' || !value) continue;
        if (field.kind === 'date') parts.push(formatDate(value));
        else if (field.kind === 'select') parts.push(value);
    }
    return parts;
}

function featuredLabel(type: ContentType, entry: Entry): string | null {
    const field = type.fields.find(
        (f) => f.kind === 'boolean' && entry.values[f.id] === 'TRUE'
    );
    return field ? field.label : null;
}

export function EntriesScreen({ typeId }: { typeId: string }) {
    const project = useProject();
    const store = useStore();
    const uid = useId();
    const type = project.types.find((t) => t.id === typeId)!;
    const entries = useQuery(
        (s) => s.listEntries(project.id, typeId),
        [project.id, typeId]
    );
    const [announcement, setAnnouncement] = useState('');
    const focusAfter = useRef<string | null>(null);

    useEffect(() => {
        if (!focusAfter.current) return;
        const el = document.getElementById(focusAfter.current);
        if (el && !(el as HTMLButtonElement).disabled) {
            el.focus();
            focusAfter.current = null;
        }
    });

    const base = `/projects/${project.id}/types/${type.id}`;
    const imageField = type.fields.find((f) => f.kind === 'image');

    async function move(
        entry: Entry,
        index: number,
        by: -1 | 1,
        total: number
    ) {
        const to = index + by;
        const edge = to === 0 || to === total - 1;
        focusAfter.current = `${uid}-${entry.id}-${edge ? (by === -1 ? 'down' : 'up') : by === -1 ? 'up' : 'down'}`;
        setAnnouncement(`Moving ${entryTitle(type, entry)}…`);
        try {
            await store.moveEntry(project.id, type.id, entry.id, by);
        } catch (error) {
            focusAfter.current = null;
            setAnnouncement('');
            toastProblem(error, store);
            return;
        }
        setAnnouncement(
            `${entryTitle(type, entry)} moved to position ${to + 1} of ${total}.`
        );
    }

    async function remove(entry: Entry) {
        try {
            await store.deleteEntry(project.id, type.id, entry.id);
        } catch (error) {
            toastProblem(error, store);
            return;
        }
        toast.success(`Deleted “${entryTitle(type, entry)}”`);
        focusAfter.current = `${uid}-new`;
    }

    return (
        <>
            <Link
                href={`/projects/${project.id}`}
                className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
                <ArrowLeftIcon aria-hidden="true" className="size-4" /> Content
            </Link>
            <PageHeader
                className="mt-4"
                title={type.label}
                description={
                    entries.status === 'ready'
                        ? `${plural(entries.data.length, 'entry', 'entries')}. Your site shows them in this order.`
                        : 'Your site shows them in this order.'
                }
                actions={
                    <>
                        <Button asChild variant="outline">
                            <Link href={`${base}/fields`}>
                                <SlidersHorizontalIcon aria-hidden="true" />{' '}
                                Fields
                            </Link>
                        </Button>
                        <Button asChild id={`${uid}-new`}>
                            <Link href={`${base}/entries/new`}>
                                <PlusIcon aria-hidden="true" /> New entry
                            </Link>
                        </Button>
                    </>
                }
            />
            <div aria-live="polite" className="sr-only">
                {announcement}
            </div>
            <div className="mt-8">
                {entries.status === 'loading' ? (
                    <LoadingBlock
                        label={`Loading ${type.label.toLowerCase()}`}
                    />
                ) : entries.status === 'error' ? (
                    <GoogleProblem error={entries.error} />
                ) : entries.data.length === 0 ? (
                    <EmptyState
                        icon={<PlusIcon />}
                        title={`No ${type.label.toLowerCase()} yet`}
                        action={
                            <Button asChild>
                                <Link href={`${base}/entries/new`}>
                                    Write the first one
                                </Link>
                            </Button>
                        }
                    >
                        Each entry shows up on your site as soon as you save it.
                    </EmptyState>
                ) : (
                    <ol className="divide-y overflow-hidden rounded-2xl border bg-card">
                        {entries.data.map((entry, index) => {
                            const title = entryTitle(type, entry);
                            const image = imageField
                                ? entry.values[imageField.id]
                                : undefined;
                            const meta = entryMeta(type, entry);
                            const featured = featuredLabel(type, entry);
                            const total = entries.data.length;
                            return (
                                <li
                                    key={entry.id}
                                    className="relative flex items-center gap-4 p-3 pr-2 transition-colors has-[a.entry-link:hover]:bg-muted/50 sm:p-4"
                                >
                                    <div
                                        aria-hidden="true"
                                        className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground sm:size-16"
                                    >
                                        {isImageValue(image) && image.url ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={image.url}
                                                alt=""
                                                className="size-full object-cover"
                                            />
                                        ) : (
                                            <ImageIcon className="size-5" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h2 className="font-medium">
                                            <Link
                                                href={`${base}/entries/${entry.id}`}
                                                className="entry-link line-clamp-2 rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                                            >
                                                {title}
                                            </Link>
                                        </h2>
                                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                                            {meta.map((m) => (
                                                <span key={m}>{m}</span>
                                            ))}
                                            {featured ? (
                                                <Badge variant="secondary">
                                                    {featured}
                                                </Badge>
                                            ) : null}
                                            <span className="hidden sm:inline">
                                                Edited{' '}
                                                {whenEdited(entry.updatedAt)}
                                            </span>
                                        </p>
                                    </div>
                                    <div className="relative flex shrink-0 items-center">
                                        <Button
                                            id={`${uid}-${entry.id}-up`}
                                            variant="ghost"
                                            size="icon"
                                            disabled={index === 0}
                                            onClick={() =>
                                                move(entry, index, -1, total)
                                            }
                                            aria-label={`Move “${title}” up`}
                                        >
                                            <ArrowUpIcon aria-hidden="true" />
                                        </Button>
                                        <Button
                                            id={`${uid}-${entry.id}-down`}
                                            variant="ghost"
                                            size="icon"
                                            disabled={index === total - 1}
                                            onClick={() =>
                                                move(entry, index, 1, total)
                                            }
                                            aria-label={`Move “${title}” down`}
                                        >
                                            <ArrowDownIcon aria-hidden="true" />
                                        </Button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`Delete “${title}”`}
                                                >
                                                    <Trash2Icon aria-hidden="true" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>
                                                        Delete “{title}”?
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        It comes off your site
                                                        and out of your Google
                                                        Sheet. You can get it
                                                        back from the sheet’s
                                                        version history.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>
                                                        Keep it
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        variant="destructive"
                                                        onClick={() =>
                                                            remove(entry)
                                                        }
                                                    >
                                                        Delete
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                )}
            </div>
        </>
    );
}
