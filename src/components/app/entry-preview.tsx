import { GlobeIcon } from 'lucide-react';

import {
    isImageValue,
    isLinkValue,
    type ContentType,
    type FieldValue,
} from '@/lib/content/model';
import { urlProblem } from '@/lib/content/validate';
import { formatDate, hostOf } from '@/lib/format';

/**
 * A plain stand-in for the person's site, so they can see their words in
 * place while they type. It's deliberately simple: the real site brings its
 * own design.
 */
export function EntryPreview({
    type,
    values,
    siteUrl,
}: {
    type: ContentType;
    values: Record<string, FieldValue>;
    siteUrl: string;
}) {
    const firstText = type.fields.find((f) => f.kind === 'text');
    const firstImage = type.fields.find((f) => f.kind === 'image');
    const hero = firstImage ? values[firstImage.id] : undefined;
    const heroUrl =
        isImageValue(hero) && hero.url && !urlProblem(hero.url, 'src')
            ? hero.url
            : '';
    const heading = firstText ? (values[firstText.id] as string) : '';

    const meta: string[] = [];
    for (const field of type.fields) {
        const v = values[field.id];
        if (typeof v !== 'string' || !v) continue;
        if (field.kind === 'date') meta.push(formatDate(v));
        if (field.kind === 'select' || field.kind === 'number') meta.push(v);
    }

    const host = siteUrl ? hostOf(siteUrl) : 'your-site.com';
    const path =
        type.mode === 'single' ? '' : `/${type.key.replace(/_/g, '-')}`;

    return (
        <div>
            <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                <div className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5">
                    <span aria-hidden="true" className="flex gap-1.5">
                        <span className="size-2.5 rounded-full bg-control/40" />
                        <span className="size-2.5 rounded-full bg-control/40" />
                        <span className="size-2.5 rounded-full bg-control/40" />
                    </span>
                    <span className="ml-2 flex min-w-0 items-center gap-1.5 truncate rounded-md bg-background px-2.5 py-1 text-xs text-muted-foreground">
                        <GlobeIcon
                            aria-hidden="true"
                            className="size-3 shrink-0"
                        />
                        <span className="truncate">
                            {host}
                            {path}
                        </span>
                    </span>
                </div>
                <article className="bg-[oklch(0.995_0.004_85)] text-[oklch(0.22_0.01_60)] dark:bg-[oklch(0.22_0.008_60)] dark:text-[oklch(0.95_0.006_85)]">
                    {heroUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={heroUrl}
                            alt={isImageValue(hero) ? hero.alt : ''}
                            className="aspect-video w-full object-cover"
                        />
                    ) : null}
                    <div className="space-y-4 p-6 sm:p-8">
                        {meta.length ? (
                            <p className="text-xs font-medium tracking-wide text-[oklch(0.5_0.02_60)] uppercase dark:text-[oklch(0.75_0.02_85)]">
                                {meta.join(' · ')}
                            </p>
                        ) : null}
                        <p className="font-serif text-[1.75rem] leading-tight font-semibold text-balance">
                            {heading || (
                                <span className="text-[oklch(0.6_0.01_60)]">
                                    {firstText?.label ?? type.label}
                                </span>
                            )}
                        </p>
                        {type.fields.map((field) => {
                            const v = values[field.id];
                            if (field === firstText || field === firstImage)
                                return null;
                            if (
                                field.kind === 'text' ||
                                field.kind === 'longText'
                            )
                                return typeof v === 'string' && v ? (
                                    <p
                                        key={field.id}
                                        className="leading-relaxed whitespace-pre-line"
                                    >
                                        {v}
                                    </p>
                                ) : null;
                            if (
                                field.kind === 'link' &&
                                isLinkValue(v) &&
                                v.text
                            )
                                return (
                                    <p key={field.id}>
                                        <span className="inline-flex rounded-full bg-[oklch(0.25_0.02_60)] px-5 py-2.5 text-sm font-medium text-[oklch(0.98_0.005_85)] dark:bg-[oklch(0.95_0.006_85)] dark:text-[oklch(0.22_0.01_60)]">
                                            {v.text}
                                        </span>
                                    </p>
                                );
                            if (
                                field.kind === 'image' &&
                                isImageValue(v) &&
                                v.url &&
                                !urlProblem(v.url, 'src')
                            )
                                return (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        key={field.id}
                                        src={v.url}
                                        alt={v.alt}
                                        className="w-full rounded-lg"
                                    />
                                );
                            if (field.kind === 'boolean' && v === 'TRUE')
                                return (
                                    <p key={field.id}>
                                        <span className="inline-flex rounded-full border border-current/30 px-2.5 py-0.5 text-xs font-medium">
                                            {field.label}
                                        </span>
                                    </p>
                                );
                            return null;
                        })}
                    </div>
                </article>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
                A simple preview. Your site keeps its own design.
            </p>
        </div>
    );
}
