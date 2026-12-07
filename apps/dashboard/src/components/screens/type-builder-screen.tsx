'use client';

import {
    ArrowDownIcon,
    ArrowLeftIcon,
    ArrowUpIcon,
    ChevronDownIcon,
    PlusIcon,
    Trash2Icon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { ChoiceCard } from '@/components/app/choice-card';
import { FieldKindIcon } from '@/components/app/field-kind-icon';
import { GoogleProblem, toastProblem } from '@/components/app/google-problem';
import { PageHeader } from '@/components/app/page-header';
import { useProject } from '@/components/app/project-context';
import { NotFoundPanel } from '@/components/app/states';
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
import { Button } from '@/components/atoms/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/atoms/dropdown-menu';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/atoms/select';
import { Switch } from '@/components/atoms/switch';
import { Textarea } from '@/components/atoms/textarea';
import {
    keyProblem,
    META_TAB,
    newId,
    toKey,
    uniqueKey,
} from '@/lib/content/keys';
import {
    FIELD_KINDS,
    KIND_DESCRIPTIONS,
    KIND_LABELS,
    type ContentType,
    type Field,
    type FieldKind,
} from '@/lib/content/model';
import { columnsFor } from '@/lib/content/sheet-layout';
import { cn } from '@/lib/utils';

type Errors = Record<string, string>;

function blankType(): ContentType {
    return {
        id: newId('type'),
        key: '',
        label: '',
        mode: 'collection',
        fields: [
            {
                id: newId('field'),
                key: 'title',
                label: 'Title',
                kind: 'text',
                required: true,
            },
        ],
    };
}

/** Every column name a set of fields uses, so new keys can't collide with `_alt`/`_url` columns. */
function columnNames(fields: Field[], except?: string): string[] {
    return fields
        .filter((f) => f.id !== except)
        .flatMap((f) => columnsFor(f).map((c) => c.name));
}

export function TypeBuilderScreen({ typeId }: { typeId?: string }) {
    const project = useProject();
    const store = useStore();
    const router = useRouter();
    const uid = useId();
    const existing = typeId
        ? project.types.find((t) => t.id === typeId)
        : undefined;
    const isNew = !typeId;

    const [draft, setDraft] = useState<ContentType>(() =>
        existing ? structuredClone(existing) : blankType()
    );
    /** Fields already in the sheet: their keys stay put when the label changes. */
    const savedFieldIds = useMemo(
        () => new Set(existing?.fields.map((f) => f.id) ?? []),
        [existing]
    );
    const [openOptions, setOpenOptions] = useState<Set<string>>(new Set());
    const [errors, setErrors] = useState<Errors>({});
    const [announcement, setAnnouncement] = useState('');
    const [busy, setBusy] = useState(false);
    const summaryRef = useRef<HTMLDivElement>(null);
    const [saveError, setSaveError] = useState<unknown>(null);
    const saveErrorRef = useRef<HTMLDivElement>(null);
    const focusAfter = useRef<string | null>(null);
    /** Set by "Add a field"; used when the menu closes. */
    const addFocus = useRef<string | null>(null);

    const dirty = JSON.stringify(draft) !== JSON.stringify(existing ?? null);

    useEffect(() => {
        if (!focusAfter.current) return;
        document.getElementById(focusAfter.current)?.focus();
        focusAfter.current = null;
    });

    if (typeId && !existing)
        return (
            <NotFoundPanel
                what="content type"
                backHref={`/projects/${project.id}`}
                backLabel="Back to content"
            />
        );

    const base = `/projects/${project.id}`;
    const otherTypeKeys = project.types
        .filter((t) => t.id !== draft.id)
        .map((t) => t.key);

    function setType(patch: Partial<ContentType>) {
        setDraft((d) => {
            const next = { ...d, ...patch };
            if (isNew && patch.label !== undefined)
                next.key = uniqueKey(toKey(patch.label, 'content'), [
                    ...otherTypeKeys,
                    META_TAB,
                ]);
            return next;
        });
    }

    function setField(id: string, patch: Partial<Field>) {
        setDraft((d) => ({
            ...d,
            fields: d.fields.map((f) => {
                if (f.id !== id) return f;
                const next = { ...f, ...patch };
                if (!savedFieldIds.has(id) && patch.label !== undefined)
                    next.key = uniqueKey(
                        toKey(patch.label),
                        columnNames(d.fields, id)
                    );
                return next;
            }),
        }));
    }

    function addField(kind: FieldKind) {
        const id = newId('field');
        setDraft((d) => {
            const label = KIND_LABELS[kind];
            const field: Field = {
                id,
                kind,
                label,
                key: uniqueKey(toKey(label), columnNames(d.fields)),
                required: false,
                ...(kind === 'select'
                    ? { options: ['First option', 'Second option'] }
                    : {}),
            };
            return { ...d, fields: [...d.fields, field] };
        });
        addFocus.current = `${uid}-${id}-label`;
        setAnnouncement(
            `Added a ${KIND_LABELS[kind].toLowerCase()} field at the end.`
        );
    }

    function moveField(id: string, by: -1 | 1) {
        const from = draft.fields.findIndex((f) => f.id === id);
        const to = from + by;
        if (to < 0 || to >= draft.fields.length) return;
        const fields = [...draft.fields];
        const [moved] = fields.splice(from, 1);
        fields.splice(to, 0, moved!);
        setDraft({ ...draft, fields });
        // Keep focus on the same button, or the other one at the ends.
        const edge =
            (by === -1 && to === 0) || (by === 1 && to === fields.length - 1);
        focusAfter.current = `${uid}-${id}-${edge ? (by === -1 ? 'down' : 'up') : by === -1 ? 'up' : 'down'}`;
        setAnnouncement(
            `${moved!.label || 'Field'} moved to position ${to + 1} of ${fields.length}.`
        );
    }

    function removeField(id: string) {
        const index = draft.fields.findIndex((f) => f.id === id);
        const field = draft.fields[index];
        const fields = draft.fields.filter((f) => f.id !== id);
        setDraft({ ...draft, fields });
        const neighbor = fields[Math.min(index, fields.length - 1)];
        focusAfter.current = neighbor
            ? `${uid}-${neighbor.id}-label`
            : `${uid}-add`;
        setAnnouncement(`${field?.label || 'Field'} removed.`);
    }

    function validate(): Errors {
        const next: Errors = {};
        if (!draft.label.trim()) next.label = 'Give this content type a name.';
        const typeKeyProblem = keyProblem(draft.key, otherTypeKeys);
        if (draft.label.trim() && typeKeyProblem)
            next.key = typeKeyProblem.replace('field', 'content type');
        if (draft.fields.length === 0) next.fields = 'Add at least one field.';
        for (const field of draft.fields) {
            if (!field.label.trim())
                next[`${field.id}-label`] = 'Give this field a name.';
            const problem = keyProblem(
                field.key,
                columnNames(draft.fields, field.id)
            );
            if (problem && field.label.trim())
                next[`${field.id}-key`] = problem;
            if (
                field.kind === 'select' &&
                !(field.options ?? []).some((o) => o.trim())
            )
                next[`${field.id}-options`] = 'Add at least one choice.';
        }
        return next;
    }

    async function save(event: React.FormEvent) {
        event.preventDefault();
        const found = validate();
        setErrors(found);
        if (Object.keys(found).length > 0) {
            // Open the options panels that hold an error, then show the summary.
            setOpenOptions((open) => {
                const next = new Set(open);
                for (const f of draft.fields)
                    if (found[`${f.id}-key`] || found[`${f.id}-options`])
                        next.add(f.id);
                return next;
            });
            requestAnimationFrame(() => summaryRef.current?.focus());
            return;
        }
        setBusy(true);
        const clean: ContentType = {
            ...draft,
            label: draft.label.trim(),
            fields: draft.fields.map((f) => ({
                ...f,
                label: f.label.trim(),
                help: f.help?.trim() || undefined,
                options:
                    f.kind === 'select'
                        ? (f.options ?? []).map((o) => o.trim()).filter(Boolean)
                        : undefined,
            })),
        };
        setSaveError(null);
        try {
            await store.saveContentType(project.id, clean);
        } catch (error) {
            setBusy(false);
            setSaveError(error);
            requestAnimationFrame(() => saveErrorRef.current?.focus());
            return;
        }
        setBusy(false);
        toast.success(isNew ? `${clean.label} is ready` : 'Fields saved', {
            description: isNew
                ? 'We added it to your Google Sheet.'
                : 'Your Google Sheet has the new fields.',
        });
        router.push(`${base}/types/${clean.id}`);
    }

    async function deleteType() {
        try {
            await store.deleteContentType(project.id, draft.id);
        } catch (error) {
            toastProblem(error, store);
            return;
        }
        toast.success(`${draft.label} deleted`);
        router.push(base);
    }

    const errorList = Object.entries(errors);
    const fieldTarget = (key: string) => {
        if (key === 'label') return `${uid}-type-label`;
        if (key === 'key') return `${uid}-type-key`;
        if (key === 'fields') return `${uid}-add`;
        const [fieldId, part] = [
            key.slice(0, key.lastIndexOf('-')),
            key.slice(key.lastIndexOf('-') + 1),
        ];
        return `${uid}-${fieldId}-${part}`;
    };

    return (
        <form onSubmit={save} noValidate className="pb-28">
            <Link
                href={existing ? `${base}/types/${existing.id}` : base}
                className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
                <ArrowLeftIcon aria-hidden="true" className="size-4" />
                {existing ? existing.label : 'Content'}
            </Link>
            <PageHeader
                className="mt-4"
                title={isNew ? 'New content type' : `${existing!.label} fields`}
                description="Fields are the boxes people fill in. Each one becomes something your site can show."
            />

            <div aria-live="polite" className="sr-only">
                {announcement}
            </div>

            {saveError ? (
                <GoogleProblem
                    ref={saveErrorRef}
                    error={saveError}
                    retry={false}
                    note="Your changes are still here. Press save to try again."
                    className="mt-6"
                />
            ) : null}
            {errorList.length > 0 ? (
                <div
                    ref={summaryRef}
                    tabIndex={-1}
                    role="alert"
                    className="mt-6 rounded-xl border border-destructive/40 bg-destructive/5 p-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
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
                                    href={`#${fieldTarget(key)}`}
                                >
                                    {message}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}

            <section
                aria-labelledby={`${uid}-about`}
                className="mt-8 grid gap-6 lg:grid-cols-[16rem_1fr]"
            >
                <div>
                    <h2 id={`${uid}-about`} className="font-semibold">
                        About it
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        What it’s called, and whether there’s one or many.
                    </p>
                </div>
                <div className="space-y-6 rounded-2xl border bg-card p-5 sm:p-6">
                    <div className="space-y-2">
                        <Label htmlFor={`${uid}-type-label`}>Name</Label>
                        <Input
                            id={`${uid}-type-label`}
                            value={draft.label}
                            onChange={(e) => setType({ label: e.target.value })}
                            placeholder="Blog posts"
                            aria-invalid={Boolean(errors.label)}
                            aria-describedby={`${uid}-type-key-help`}
                        />
                        {errors.label ? (
                            <p className="text-sm text-destructive">
                                {errors.label}
                            </p>
                        ) : null}
                        <p
                            id={`${uid}-type-key-help`}
                            className="text-sm text-muted-foreground"
                        >
                            Your site calls it{' '}
                            <code
                                id={`${uid}-type-key`}
                                tabIndex={errors.key ? -1 : undefined}
                                className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem] text-foreground"
                            >
                                {draft.key || '…'}
                            </code>
                            {isNew
                                ? ', from the name.'
                                : '. This stays the same if you rename it.'}
                        </p>
                        {errors.key ? (
                            <p className="text-sm text-destructive">
                                {errors.key}
                            </p>
                        ) : null}
                    </div>
                    <fieldset>
                        <legend className="text-sm font-medium">
                            How many will there be?
                        </legend>
                        <div className="mt-2 grid gap-3 sm:grid-cols-2">
                            <ChoiceCard
                                name={`${uid}-mode`}
                                value="single"
                                checked={draft.mode === 'single'}
                                onChange={() => setType({ mode: 'single' })}
                                title="Just one"
                                description="Like your homepage or an About page."
                            />
                            <ChoiceCard
                                name={`${uid}-mode`}
                                value="collection"
                                checked={draft.mode === 'collection'}
                                onChange={() => setType({ mode: 'collection' })}
                                title="A list"
                                description="Like blog posts, products or events."
                            />
                        </div>
                        {existing &&
                        existing.mode === 'collection' &&
                        draft.mode === 'single' ? (
                            <p className="mt-3 rounded-lg bg-muted p-3 text-sm">
                                If there’s more than one entry, only the first
                                one is kept on your site. The rest stay in your
                                sheet.
                            </p>
                        ) : null}
                    </fieldset>
                </div>
            </section>

            <section
                aria-labelledby={`${uid}-fields`}
                className="mt-10 grid gap-6 lg:grid-cols-[16rem_1fr]"
            >
                <div>
                    <h2 id={`${uid}-fields`} className="font-semibold">
                        Fields
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        In the order they show in the form. Use the arrows to
                        move them.
                    </p>
                </div>
                <div>
                    <ol className="space-y-3">
                        {draft.fields.map((field, index) => {
                            const fid = `${uid}-${field.id}`;
                            const saved = savedFieldIds.has(field.id);
                            const open = openOptions.has(field.id);
                            const labelError = errors[`${field.id}-label`];
                            const keyError = errors[`${field.id}-key`];
                            const optionsError = errors[`${field.id}-options`];
                            return (
                                <li
                                    key={field.id}
                                    aria-label={`${field.label || 'Untitled field'}, ${KIND_LABELS[field.kind]}, ${index + 1} of ${draft.fields.length}`}
                                    className="rounded-2xl border bg-card p-4 sm:p-5"
                                >
                                    <div className="flex items-center gap-3">
                                        <span
                                            aria-hidden="true"
                                            className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
                                        >
                                            <FieldKindIcon
                                                kind={field.kind}
                                                className="size-4"
                                            />
                                        </span>
                                        <p className="min-w-0 flex-1 truncate text-sm">
                                            <span className="font-medium">
                                                {KIND_LABELS[field.kind]}
                                            </span>
                                            <span className="text-muted-foreground">
                                                {' '}
                                                · {index + 1} of{' '}
                                                {draft.fields.length}
                                            </span>
                                        </p>
                                        <div className="flex shrink-0 items-center gap-0.5">
                                            <Button
                                                id={`${fid}-up`}
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={index === 0}
                                                onClick={() =>
                                                    moveField(field.id, -1)
                                                }
                                                aria-label={`Move ${field.label || 'field'} up`}
                                            >
                                                <ArrowUpIcon aria-hidden="true" />
                                            </Button>
                                            <Button
                                                id={`${fid}-down`}
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={
                                                    index ===
                                                    draft.fields.length - 1
                                                }
                                                onClick={() =>
                                                    moveField(field.id, 1)
                                                }
                                                aria-label={`Move ${field.label || 'field'} down`}
                                            >
                                                <ArrowDownIcon aria-hidden="true" />
                                            </Button>
                                            <RemoveFieldButton
                                                field={field}
                                                saved={saved}
                                                onConfirm={() =>
                                                    removeField(field.id)
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_12rem]">
                                        <div className="space-y-1.5">
                                            <Label htmlFor={`${fid}-label`}>
                                                Label
                                            </Label>
                                            <Input
                                                id={`${fid}-label`}
                                                value={field.label}
                                                onChange={(e) =>
                                                    setField(field.id, {
                                                        label: e.target.value,
                                                    })
                                                }
                                                aria-invalid={Boolean(
                                                    labelError
                                                )}
                                            />
                                            {labelError ? (
                                                <p className="text-sm text-destructive">
                                                    {labelError}
                                                </p>
                                            ) : null}
                                        </div>
                                        {saved ? null : (
                                            <div className="space-y-1.5">
                                                <Label htmlFor={`${fid}-kind`}>
                                                    Kind
                                                </Label>
                                                <Select
                                                    value={field.kind}
                                                    onValueChange={(kind) =>
                                                        setField(field.id, {
                                                            kind: kind as FieldKind,
                                                            options:
                                                                kind ===
                                                                'select'
                                                                    ? (field.options ?? [
                                                                          'First option',
                                                                      ])
                                                                    : undefined,
                                                        })
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id={`${fid}-kind`}
                                                        className="w-full"
                                                    >
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {FIELD_KINDS.map(
                                                            (kind) => (
                                                                <SelectItem
                                                                    key={kind}
                                                                    value={kind}
                                                                >
                                                                    <FieldKindIcon
                                                                        kind={
                                                                            kind
                                                                        }
                                                                    />
                                                                    {
                                                                        KIND_LABELS[
                                                                            kind
                                                                        ]
                                                                    }
                                                                </SelectItem>
                                                            )
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <Switch
                                                id={`${fid}-required`}
                                                checked={field.required}
                                                onCheckedChange={(v) =>
                                                    setField(field.id, {
                                                        required: v,
                                                    })
                                                }
                                            />
                                            <Label
                                                htmlFor={`${fid}-required`}
                                                className="font-normal"
                                            >
                                                Required
                                            </Label>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            aria-expanded={open}
                                            aria-controls={`${fid}-options-panel`}
                                            onClick={() =>
                                                setOpenOptions((s) => {
                                                    const next = new Set(s);
                                                    if (next.has(field.id))
                                                        next.delete(field.id);
                                                    else next.add(field.id);
                                                    return next;
                                                })
                                            }
                                        >
                                            More options
                                            <ChevronDownIcon
                                                aria-hidden="true"
                                                className={cn(
                                                    'transition-transform',
                                                    open && 'rotate-180'
                                                )}
                                            />
                                        </Button>
                                    </div>

                                    <div
                                        id={`${fid}-options-panel`}
                                        hidden={!open}
                                        className="mt-4 space-y-4 border-t pt-4"
                                    >
                                        <div className="space-y-1.5">
                                            <Label htmlFor={`${fid}-help`}>
                                                Hint
                                            </Label>
                                            <Input
                                                id={`${fid}-help`}
                                                value={field.help ?? ''}
                                                onChange={(e) =>
                                                    setField(field.id, {
                                                        help: e.target.value,
                                                    })
                                                }
                                                placeholder="Shows under the box, to help whoever fills it in."
                                            />
                                        </div>
                                        {field.kind === 'select' ? (
                                            <div className="space-y-1.5">
                                                <Label
                                                    htmlFor={`${fid}-options`}
                                                >
                                                    Choices, one per line
                                                </Label>
                                                <Textarea
                                                    id={`${fid}-options`}
                                                    rows={4}
                                                    value={(
                                                        field.options ?? []
                                                    ).join('\n')}
                                                    onChange={(e) =>
                                                        setField(field.id, {
                                                            options:
                                                                e.target.value.split(
                                                                    '\n'
                                                                ),
                                                        })
                                                    }
                                                    aria-invalid={Boolean(
                                                        optionsError
                                                    )}
                                                />
                                                {optionsError ? (
                                                    <p className="text-sm text-destructive">
                                                        {optionsError}
                                                    </p>
                                                ) : null}
                                            </div>
                                        ) : null}
                                        <KeyEditor
                                            id={`${fid}-key`}
                                            field={field}
                                            saved={saved}
                                            error={keyError}
                                            onChange={(key) =>
                                                setField(field.id, { key })
                                            }
                                        />
                                    </div>
                                </li>
                            );
                        })}
                    </ol>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                id={`${uid}-add`}
                                type="button"
                                variant="outline"
                                size="lg"
                                className="mt-4 w-full border-dashed sm:w-auto"
                            >
                                <PlusIcon aria-hidden="true" /> Add a field
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="start"
                            className="w-72"
                            onCloseAutoFocus={(event) => {
                                // Send focus to the new field's label, not back to the button.
                                const target = addFocus.current;
                                if (!target) return;
                                event.preventDefault();
                                requestAnimationFrame(() => {
                                    const el = document.getElementById(target);
                                    if (el instanceof HTMLInputElement)
                                        el.select();
                                    el?.focus();
                                    addFocus.current = null;
                                });
                            }}
                        >
                            {FIELD_KINDS.map((kind) => (
                                <DropdownMenuItem
                                    key={kind}
                                    onSelect={() => addField(kind)}
                                    className="items-start gap-3 py-2"
                                >
                                    <FieldKindIcon
                                        kind={kind}
                                        className="mt-0.5"
                                    />
                                    <span>
                                        <span className="block font-medium">
                                            {KIND_LABELS[kind]}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {KIND_DESCRIPTIONS[kind]}
                                        </span>
                                    </span>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    {errors.fields ? (
                        <p className="mt-2 text-sm text-destructive">
                            {errors.fields}
                        </p>
                    ) : null}
                </div>
            </section>

            {existing ? (
                <section
                    aria-labelledby={`${uid}-danger`}
                    className="mt-12 grid gap-6 lg:grid-cols-[16rem_1fr]"
                >
                    <div>
                        <h2 id={`${uid}-danger`} className="font-semibold">
                            Delete
                        </h2>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/30 p-5">
                        <p className="max-w-md text-sm text-muted-foreground">
                            Removes {existing.label.toLowerCase()} and its tab
                            from your Google Sheet. Parts of your site that use
                            it will show their fallback text.
                        </p>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button type="button" variant="destructive">
                                    <Trash2Icon aria-hidden="true" /> Delete{' '}
                                    {existing.label.toLowerCase()}
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>
                                        Delete {existing.label.toLowerCase()}?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                        Its tab and every entry in it are
                                        removed from your Google Sheet. You can
                                        get it back from the sheet’s version
                                        history in Google Sheets.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>
                                        Keep it
                                    </AlertDialogCancel>
                                    <AlertDialogAction
                                        variant="destructive"
                                        onClick={deleteType}
                                    >
                                        Delete
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </div>
                </section>
            ) : null}

            <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/90 backdrop-blur">
                <div className="mx-auto flex max-w-6xl items-center justify-end gap-3 px-4 py-3 sm:px-6">
                    <p
                        className="mr-auto text-sm text-muted-foreground"
                        aria-live="polite"
                    >
                        {dirty ? 'You have unsaved changes.' : ''}
                    </p>
                    <Button asChild type="button" variant="outline" size="lg">
                        <Link
                            href={
                                existing ? `${base}/types/${existing.id}` : base
                            }
                        >
                            Cancel
                        </Link>
                    </Button>
                    <Button type="submit" size="lg" disabled={busy}>
                        {busy ? 'Saving…' : isNew ? 'Create' : 'Save fields'}
                    </Button>
                </div>
            </div>
        </form>
    );
}

function RemoveFieldButton({
    field,
    saved,
    onConfirm,
}: {
    field: Field;
    saved: boolean;
    onConfirm: () => void;
}) {
    const label = `Remove ${field.label || 'field'}`;
    if (!saved)
        return (
            <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onConfirm}
                aria-label={label}
            >
                <Trash2Icon aria-hidden="true" />
            </Button>
        );
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                >
                    <Trash2Icon aria-hidden="true" />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Remove {field.label}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        When you save, its column and everything typed in it are
                        removed from your Google Sheet. Your site will show its
                        fallback text where it used{' '}
                        <code className="font-mono">{field.key}</code>.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Keep it</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        onClick={onConfirm}
                    >
                        Remove
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function KeyEditor({
    id,
    field,
    saved,
    error,
    onChange,
}: {
    id: string;
    field: Field;
    saved: boolean;
    error?: string;
    onChange: (key: string) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [original] = useState(field.key);
    const extra = columnsFor(field)
        .slice(1)
        .map((c) => c.name);

    return (
        <div className="space-y-1.5">
            <Label htmlFor={id}>Name in your site’s code</Label>
            {saved && !editing ? (
                <div className="flex flex-wrap items-center gap-2">
                    <code
                        id={id}
                        tabIndex={error ? -1 : undefined}
                        className="rounded bg-muted px-2 py-1 font-mono text-[0.8125rem]"
                    >
                        {field.key}
                    </code>
                    <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="px-1"
                        onClick={() => setEditing(true)}
                    >
                        Change
                    </Button>
                </div>
            ) : (
                <Input
                    id={id}
                    value={field.key}
                    onChange={(e) =>
                        onChange(
                            e.target.value.toLowerCase().replace(/\s+/g, '_')
                        )
                    }
                    className="font-mono"
                    aria-invalid={Boolean(error)}
                    aria-describedby={`${id}-help`}
                    spellCheck={false}
                    autoCapitalize="off"
                />
            )}
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <p id={`${id}-help`} className="text-sm text-muted-foreground">
                {saved && field.key !== original ? (
                    <>
                        Pages that use{' '}
                        <code className="font-mono">{original}</code> will show
                        their fallback text until you update them to{' '}
                        <code className="font-mono">{field.key}</code>.
                    </>
                ) : saved ? (
                    'Renaming the label never changes this, so your site keeps working.'
                ) : (
                    'Made from the label. It stays put once you save.'
                )}
                {extra.length > 0 ? (
                    <>
                        {' '}
                        Also uses{' '}
                        <code className="font-mono">{extra.join(', ')}</code>.
                    </>
                ) : null}
            </p>
        </div>
    );
}
