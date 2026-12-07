'use client';

import {
    ArrowLeftIcon,
    EyeIcon,
    PencilIcon,
    SlidersHorizontalIcon,
    Trash2Icon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';

import { EntryPreview } from '@/components/app/entry-preview';
import { GoogleProblem, toastProblem } from '@/components/app/google-problem';
import { PageHeader } from '@/components/app/page-header';
import { useProject } from '@/components/app/project-context';
import { LoadingBlock, NotFoundPanel } from '@/components/app/states';
import { useStore } from '@/components/app/store-provider';
import { FieldInput } from '@/components/app/field-input';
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
import { Button } from '@/components/atoms/button';
import { useQuery } from '@/hooks/use-query';
import {
    emptyValue,
    entryTitle,
    type ContentType,
    type Entry,
    type FieldValue,
} from '@/lib/content/model';
import { validateEntry } from '@/lib/content/validate';
import { whenEdited } from '@/lib/format';
import { cn } from '@/lib/utils';

export function EntryEditorScreen({
    typeId,
    entryId,
    single = false,
}: {
    typeId: string;
    entryId?: string;
    single?: boolean;
}) {
    const project = useProject();
    const type = project.types.find((t) => t.id === typeId);
    const entries = useQuery(
        (s) => s.listEntries(project.id, typeId),
        [project.id, typeId]
    );

    if (!type)
        return (
            <NotFoundPanel
                what="content type"
                backHref={`/projects/${project.id}`}
                backLabel="Back to content"
            />
        );
    if (entries.status === 'loading')
        return <LoadingBlock label="Loading the entry" />;
    if (entries.status === 'error')
        return <GoogleProblem error={entries.error} />;

    const entry = single
        ? entries.data[0]
        : entryId
          ? entries.data.find((e) => e.id === entryId)
          : undefined;
    if (entryId && !entry)
        return (
            <NotFoundPanel
                what="entry"
                backHref={`/projects/${project.id}/types/${type.id}`}
                backLabel={`Back to ${type.label.toLowerCase()}`}
            />
        );

    return (
        <EntryForm
            key={entry?.id ?? 'new'}
            type={type}
            entry={entry}
            single={single || type.mode === 'single'}
        />
    );
}

function initialValues(
    type: ContentType,
    entry?: Entry
): Record<string, FieldValue> {
    const values: Record<string, FieldValue> = {};
    for (const field of type.fields)
        values[field.id] = entry?.values[field.id] ?? emptyValue(field);
    return values;
}

function EntryForm({
    type,
    entry,
    single,
}: {
    type: ContentType;
    entry?: Entry;
    single: boolean;
}) {
    const project = useProject();
    const store = useStore();
    const router = useRouter();
    const uid = useId();
    const [values, setValues] = useState(() => initialValues(type, entry));
    const [saved, setSaved] = useState(() =>
        JSON.stringify(initialValues(type, entry))
    );
    const [savedAt, setSavedAt] = useState(entry?.updatedAt);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [saveError, setSaveError] = useState<unknown>(null);
    const [view, setView] = useState<'edit' | 'preview'>('edit');
    const summaryRef = useRef<HTMLDivElement>(null);
    const saveErrorRef = useRef<HTMLDivElement>(null);

    const dirty = JSON.stringify(values) !== saved;
    const listHref = `/projects/${project.id}/types/${type.id}`;
    const isNew = !entry;

    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    function setValue(fieldId: string, value: FieldValue) {
        setValues((v) => ({ ...v, [fieldId]: value }));
        // Clear a field's errors as soon as it changes.
        setErrors((e) => {
            const next = { ...e };
            for (const key of Object.keys(next))
                if (key === fieldId || key.startsWith(`${fieldId}.`))
                    delete next[key];
            return next;
        });
    }

    async function save(event: React.FormEvent) {
        event.preventDefault();
        const found = validateEntry(type.fields, values);
        setErrors(found);
        if (Object.keys(found).length > 0) {
            setView('edit');
            requestAnimationFrame(() => summaryRef.current?.focus());
            return;
        }
        setBusy(true);
        setSaveError(null);
        let result: Entry;
        try {
            result = await store.saveEntry(project.id, type.id, {
                id: entry?.id,
                values,
            });
        } catch (error) {
            // Keep everything they typed; say what happened and how to fix it.
            setBusy(false);
            setSaveError(error);
            setView('edit');
            requestAnimationFrame(() => saveErrorRef.current?.focus());
            return;
        }
        setBusy(false);
        setSaved(JSON.stringify(values));
        setSavedAt(result.updatedAt);
        toast.success('Saved', {
            description:
                'It’s in your Google Sheet. Sites using the script tag show it on the next visit.',
        });
        if (isNew && !single)
            router.replace(`${listHref}/entries/${result.id}`);
    }

    async function remove() {
        if (!entry) return;
        try {
            await store.deleteEntry(project.id, type.id, entry.id);
        } catch (error) {
            toastProblem(error, store);
            return;
        }
        toast.success(`Deleted “${entryTitle(type, entry)}”`);
        router.push(listHref);
    }

    const errorList = Object.entries(errors);
    const title = single
        ? type.label
        : isNew
          ? `New ${type.label.toLowerCase().replace(/s$/, '')}`
          : entryTitle(type, { ...entry!, values });

    return (
        <form onSubmit={save} noValidate className="pb-28">
            {single ? (
                <Link
                    href={`/projects/${project.id}`}
                    className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <ArrowLeftIcon aria-hidden="true" className="size-4" />{' '}
                    Content
                </Link>
            ) : (
                <Link
                    href={listHref}
                    className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <ArrowLeftIcon aria-hidden="true" className="size-4" />{' '}
                    {type.label}
                </Link>
            )}
            <PageHeader
                className="mt-4"
                title={title}
                description={
                    single
                        ? 'There’s just one of these. Your changes go live when you save.'
                        : isNew
                          ? 'Fill it in, check the preview, then save.'
                          : savedAt
                            ? `Last saved ${whenEdited(savedAt)}.`
                            : undefined
                }
                actions={
                    single ? (
                        <Button asChild variant="outline">
                            <Link href={`${listHref}/fields`}>
                                <SlidersHorizontalIcon aria-hidden="true" />{' '}
                                Fields
                            </Link>
                        </Button>
                    ) : undefined
                }
            />

            {/* Small screens: switch between the form and the preview. */}
            <div
                role="group"
                aria-label="Show"
                className="mt-6 inline-flex rounded-lg bg-muted p-1 lg:hidden"
            >
                {(
                    [
                        ['edit', 'Edit', PencilIcon],
                        ['preview', 'Preview', EyeIcon],
                    ] as const
                ).map(([value, label, Icon]) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={view === value}
                        onClick={() => setView(value)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-4 text-sm font-medium text-muted-foreground transition-colors focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
                    >
                        <Icon aria-hidden="true" className="size-4" /> {label}
                    </button>
                ))}
            </div>

            <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
                <div className={cn(view === 'preview' && 'hidden lg:block')}>
                    {saveError ? (
                        <GoogleProblem
                            ref={saveErrorRef}
                            error={saveError}
                            retry={false}
                            note="Your changes are still here. Press Save to try again."
                            className="mb-6"
                        />
                    ) : null}
                    {errorList.length > 0 ? (
                        <div
                            ref={summaryRef}
                            tabIndex={-1}
                            role="alert"
                            className="mb-6 rounded-xl border border-destructive/40 bg-destructive/5 p-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                        >
                            <p className="font-semibold text-destructive">
                                {errorList.length === 1
                                    ? 'One thing to fix'
                                    : `${errorList.length} things to fix`}
                            </p>
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                                {errorList.map(([key, message]) => (
                                    <li key={key}>
                                        <a
                                            className="underline underline-offset-2"
                                            href={`#${uid}-${key.replace('.', '-')}`}
                                        >
                                            {message}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    <div className="space-y-6 rounded-2xl border bg-card p-5 sm:p-6">
                        {type.fields.map((field) => (
                            <FieldInput
                                key={field.id}
                                idBase={`${uid}-${field.id}`}
                                field={field}
                                value={values[field.id] ?? emptyValue(field)}
                                errors={errors}
                                onChange={(v) => setValue(field.id, v)}
                            />
                        ))}
                    </div>
                </div>
                <aside
                    aria-label="Preview"
                    className={cn(
                        'lg:sticky lg:top-6 lg:self-start',
                        view === 'edit' && 'hidden lg:block'
                    )}
                >
                    <EntryPreview
                        type={type}
                        values={values}
                        siteUrl={project.siteUrl}
                    />
                </aside>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/90 backdrop-blur">
                <div className="mx-auto flex max-w-6xl items-center justify-end gap-2 px-4 py-3 sm:gap-3 sm:px-6">
                    <p
                        className="mr-auto text-sm text-muted-foreground"
                        aria-live="polite"
                    >
                        {busy
                            ? 'Saving to your Google Sheet…'
                            : saveError
                              ? 'Not saved yet'
                              : dirty
                                ? 'Unsaved changes'
                                : savedAt
                                  ? 'All changes saved'
                                  : ''}
                    </p>
                    {entry && !single ? (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="lg"
                                    aria-label="Delete this entry"
                                >
                                    <Trash2Icon aria-hidden="true" />
                                    <span className="hidden sm:inline">
                                        Delete
                                    </span>
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>
                                        Delete “{entryTitle(type, entry)}”?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                        It comes off your site and out of your
                                        Google Sheet. You can get it back from
                                        the sheet’s version history.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>
                                        Keep it
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                        variant="destructive"
                                        onClick={remove}
                                    >
                                        Delete
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    ) : null}
                    <Button
                        type="submit"
                        size="lg"
                        disabled={busy || (!dirty && !isNew)}
                    >
                        {busy ? 'Saving…' : 'Save'}
                    </Button>
                </div>
            </div>
        </form>
    );
}
