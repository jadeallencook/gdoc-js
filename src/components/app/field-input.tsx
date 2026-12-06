'use client';

import { ImageIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Checkbox } from '@/components/app/checkbox';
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
    isImageValue,
    isLinkValue,
    type Field,
    type FieldValue,
} from '@/lib/content/model';

const NONE = '__none__';

function Hint({ id, children }: { id: string; children: ReactNode }) {
    return (
        <p id={id} className="text-sm text-muted-foreground">
            {children}
        </p>
    );
}

function ErrorText({ id, children }: { id: string; children?: string }) {
    if (!children) return null;
    return (
        <p id={id} className="text-sm font-medium text-destructive">
            {children}
        </p>
    );
}

function describedBy(...ids: (string | false | undefined)[]) {
    const list = ids.filter(Boolean);
    return list.length ? list.join(' ') : undefined;
}

function RequiredMark({ required }: { required: boolean }) {
    return required ? (
        <span className="font-normal text-muted-foreground"> (required)</span>
    ) : null;
}

/** One field in the entry form, by kind. Every input has a visible label, hint and error wiring. */
export function FieldInput({
    idBase,
    field,
    value,
    errors,
    onChange,
}: {
    idBase: string;
    field: Field;
    value: FieldValue;
    errors: Record<string, string>;
    onChange: (value: FieldValue) => void;
}) {
    const helpId = field.help ? `${idBase}-help` : undefined;

    if (field.kind === 'image') {
        const v = isImageValue(value) ? value : { url: '', alt: '' };
        const urlError = errors[`${field.id}.url`];
        const altError = errors[`${field.id}.alt`];
        return (
            <fieldset className="space-y-4">
                <legend className="text-sm font-semibold">
                    {field.label}
                    <RequiredMark required={field.required} />
                </legend>
                {field.help ? <Hint id={helpId!}>{field.help}</Hint> : null}
                <div className="flex flex-col gap-4 sm:flex-row">
                    <ImageThumb url={v.url} />
                    <div className="min-w-0 flex-1 space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor={`${idBase}-url`}>
                                Image address
                            </Label>
                            <Input
                                id={`${idBase}-url`}
                                type="url"
                                inputMode="url"
                                value={v.url}
                                placeholder="https://"
                                onChange={(e) =>
                                    onChange({ ...v, url: e.target.value })
                                }
                                aria-invalid={Boolean(urlError)}
                                aria-describedby={describedBy(
                                    helpId,
                                    `${idBase}-url-hint`,
                                    urlError && `${idBase}-url-error`
                                )}
                            />
                            <Hint id={`${idBase}-url-hint`}>
                                A link to a picture online. Uploads come later.
                            </Hint>
                            <ErrorText id={`${idBase}-url-error`}>
                                {urlError}
                            </ErrorText>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor={`${idBase}-alt`}>Alt text</Label>
                            <Textarea
                                id={`${idBase}-alt`}
                                rows={2}
                                value={v.alt}
                                disabled={v.decorative}
                                onChange={(e) =>
                                    onChange({ ...v, alt: e.target.value })
                                }
                                aria-invalid={Boolean(altError)}
                                aria-describedby={describedBy(
                                    `${idBase}-alt-hint`,
                                    altError && `${idBase}-alt-error`
                                )}
                            />
                            <Hint id={`${idBase}-alt-hint`}>
                                Describe the picture for people who can’t see
                                it. What would you say if you were reading the
                                page out loud?
                            </Hint>
                            <ErrorText id={`${idBase}-alt-error`}>
                                {altError}
                            </ErrorText>
                            <Checkbox
                                id={`${idBase}-decorative`}
                                checked={Boolean(v.decorative)}
                                onChange={(checked) =>
                                    onChange({
                                        ...v,
                                        decorative: checked,
                                        alt: checked ? '' : v.alt,
                                    })
                                }
                                label="It’s decorative. It adds nothing to the words around it."
                            />
                        </div>
                    </div>
                </div>
            </fieldset>
        );
    }

    if (field.kind === 'link') {
        const v = isLinkValue(value) ? value : { text: '', url: '' };
        const textError = errors[`${field.id}.text`];
        const urlError = errors[`${field.id}.url`];
        return (
            <fieldset className="space-y-4">
                <legend className="text-sm font-semibold">
                    {field.label}
                    <RequiredMark required={field.required} />
                </legend>
                {field.help ? <Hint id={helpId!}>{field.help}</Hint> : null}
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor={`${idBase}-text`}>Link text</Label>
                        <Input
                            id={`${idBase}-text`}
                            value={v.text}
                            onChange={(e) =>
                                onChange({ ...v, text: e.target.value })
                            }
                            aria-invalid={Boolean(textError)}
                            aria-describedby={describedBy(
                                helpId,
                                textError && `${idBase}-text-error`
                            )}
                        />
                        <ErrorText id={`${idBase}-text-error`}>
                            {textError}
                        </ErrorText>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor={`${idBase}-url`}>Goes to</Label>
                        <Input
                            id={`${idBase}-url`}
                            type="url"
                            inputMode="url"
                            placeholder="https://"
                            value={v.url}
                            onChange={(e) =>
                                onChange({ ...v, url: e.target.value })
                            }
                            aria-invalid={Boolean(urlError)}
                            aria-describedby={describedBy(
                                urlError && `${idBase}-url-error`
                            )}
                        />
                        <ErrorText id={`${idBase}-url-error`}>
                            {urlError}
                        </ErrorText>
                    </div>
                </div>
            </fieldset>
        );
    }

    const text = typeof value === 'string' ? value : '';
    const error = errors[field.id];
    const errorId = error ? `${idBase}-error` : undefined;
    const common = {
        id: idBase,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy(helpId, errorId),
        'aria-required': field.required || undefined,
    };

    if (field.kind === 'boolean') {
        return (
            <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                    <Label htmlFor={idBase}>{field.label}</Label>
                    {field.help ? <Hint id={helpId!}>{field.help}</Hint> : null}
                </div>
                <Switch
                    id={idBase}
                    checked={text === 'TRUE'}
                    onCheckedChange={(checked) =>
                        onChange(checked ? 'TRUE' : 'FALSE')
                    }
                    aria-describedby={helpId}
                />
            </div>
        );
    }

    let control: ReactNode;
    switch (field.kind) {
        case 'longText':
            control = (
                <Textarea
                    {...common}
                    rows={6}
                    value={text}
                    onChange={(e) => onChange(e.target.value)}
                />
            );
            break;
        case 'date':
            control = (
                <Input
                    {...common}
                    type="date"
                    className="w-full sm:w-52"
                    value={text}
                    onChange={(e) => onChange(e.target.value)}
                />
            );
            break;
        case 'number':
            control = (
                <Input
                    {...common}
                    inputMode="decimal"
                    className="w-full sm:w-52"
                    value={text}
                    onChange={(e) => onChange(e.target.value)}
                />
            );
            break;
        case 'select':
            control = (
                <Select
                    value={text || NONE}
                    onValueChange={(v) => onChange(v === NONE ? '' : v)}
                >
                    <SelectTrigger {...common} className="w-full sm:w-64">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        {(field.options ?? []).map((option) => (
                            <SelectItem key={option} value={option}>
                                {option}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            );
            break;
        default:
            control = (
                <Input
                    {...common}
                    value={text}
                    onChange={(e) => onChange(e.target.value)}
                />
            );
    }

    return (
        <div className="space-y-1.5">
            <Label htmlFor={idBase}>
                {field.label}
                <RequiredMark required={field.required} />
            </Label>
            {control}
            {field.help ? <Hint id={helpId!}>{field.help}</Hint> : null}
            <ErrorText id={`${idBase}-error`}>{error}</ErrorText>
        </div>
    );
}

function ImageThumb({ url }: { url: string }) {
    const [failed, setFailed] = useState<string | null>(null);
    const showImage = url.trim() && failed !== url;
    return (
        <div
            aria-hidden="true"
            className="grid aspect-4/3 w-full max-w-56 shrink-0 place-items-center self-start overflow-hidden rounded-xl border bg-muted text-muted-foreground sm:w-40"
        >
            {showImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={url}
                    alt=""
                    className="size-full object-cover"
                    onError={() => setFailed(url)}
                />
            ) : (
                <span className="flex flex-col items-center gap-1 p-3 text-center text-xs">
                    <ImageIcon className="size-5" />
                    {failed === url && url
                        ? 'Couldn’t load this image'
                        : 'No image yet'}
                </span>
            )}
        </div>
    );
}
