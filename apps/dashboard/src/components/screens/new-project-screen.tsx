'use client';

import { ArrowLeftIcon, FileSpreadsheetIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';

import { ChoiceCard } from '@/components/app/choice-card';
import { GoogleProblem } from '@/components/app/google-problem';
import { PageHeader } from '@/components/app/page-header';
import { useStore } from '@/components/app/store-provider';
import { Button } from '@/components/atoms/button';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from '@/components/atoms/field';
import { Input } from '@/components/atoms/input';
import type { ProjectTemplate } from '@/lib/content/store';
import { urlProblem } from '@/lib/content/validate';

export function NewProjectScreen() {
    const store = useStore();
    const router = useRouter();
    const id = useId();
    const nameRef = useRef<HTMLInputElement>(null);
    const urlRef = useRef<HTMLInputElement>(null);
    const [name, setName] = useState('');
    const [siteUrl, setSiteUrl] = useState('');
    const [template, setTemplate] = useState<ProjectTemplate>('starter');
    const [errors, setErrors] = useState<{ name?: string; url?: string }>({});
    const [busy, setBusy] = useState(false);
    const [createError, setCreateError] = useState<unknown>(null);
    const createErrorRef = useRef<HTMLDivElement>(null);

    const sheetName = `${name.trim() || 'Your site'} (gdoc.js)`;

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        const next: typeof errors = {};
        if (!name.trim()) next.name = 'Give your project a name.';
        const url = siteUrl.trim();
        if (url && (urlProblem(url, 'src') || url.startsWith('/')))
            next.url = 'Use the full address, starting with https://';
        setErrors(next);
        if (next.name) return nameRef.current?.focus();
        if (next.url) return urlRef.current?.focus();
        setBusy(true);
        setCreateError(null);
        try {
            const project = await store.createProject({
                name,
                siteUrl: url,
                template,
            });
            router.push(`/projects/${project.id}`);
        } catch (error) {
            setBusy(false);
            setCreateError(error);
            requestAnimationFrame(() => createErrorRef.current?.focus());
        }
    }

    return (
        <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
            <Link
                href="/projects"
                className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
                <ArrowLeftIcon aria-hidden="true" className="size-4" /> Your
                projects
            </Link>
            <PageHeader
                className="mt-4"
                title="New project"
                description="A project holds everything one site needs. You can change all of this later."
            />
            <form onSubmit={submit} noValidate className="mt-8 space-y-8">
                <div className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
                    <Field data-invalid={Boolean(errors.name)}>
                        <FieldLabel htmlFor={`${id}-name`}>
                            What’s your site called?
                        </FieldLabel>
                        <Input
                            ref={nameRef}
                            id={`${id}-name`}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Sunrise Bakery"
                            autoComplete="off"
                            aria-invalid={Boolean(errors.name)}
                            aria-describedby={
                                errors.name ? `${id}-name-error` : undefined
                            }
                            required
                        />
                        {errors.name ? (
                            <FieldError id={`${id}-name-error`}>
                                {errors.name}
                            </FieldError>
                        ) : null}
                    </Field>
                    <Field data-invalid={Boolean(errors.url)}>
                        <FieldLabel htmlFor={`${id}-url`}>
                            Site address{' '}
                            <span className="font-normal text-muted-foreground">
                                (optional)
                            </span>
                        </FieldLabel>
                        <Input
                            ref={urlRef}
                            id={`${id}-url`}
                            type="url"
                            inputMode="url"
                            value={siteUrl}
                            onChange={(e) => setSiteUrl(e.target.value)}
                            placeholder="https://sunrisebakery.com"
                            aria-invalid={Boolean(errors.url)}
                            aria-describedby={`${id}-url-help${errors.url ? ` ${id}-url-error` : ''}`}
                        />
                        <FieldDescription id={`${id}-url-help`}>
                            Used for previews. Leave it blank if the site isn’t
                            live yet.
                        </FieldDescription>
                        {errors.url ? (
                            <FieldError id={`${id}-url-error`}>
                                {errors.url}
                            </FieldError>
                        ) : null}
                    </Field>
                </div>

                <fieldset>
                    <legend className="text-base font-semibold">
                        How do you want to start?
                    </legend>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <ChoiceCard
                            name="template"
                            value="starter"
                            checked={template === 'starter'}
                            onChange={(v) => setTemplate(v as ProjectTemplate)}
                            title="A simple site"
                            description="A homepage and a list of blog posts, ready to fill in."
                        />
                        <ChoiceCard
                            name="template"
                            value="blank"
                            checked={template === 'blank'}
                            onChange={(v) => setTemplate(v as ProjectTemplate)}
                            title="Start empty"
                            description="Set up your own content types from scratch."
                        />
                    </div>
                </fieldset>

                <div className="flex gap-3 rounded-2xl bg-brand-soft/60 p-4 text-sm sm:p-5">
                    <FileSpreadsheetIcon
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-brand-strong"
                    />
                    <p>
                        We’ll make a Google Sheet called{' '}
                        <strong className="font-semibold">{sheetName}</strong>{' '}
                        in your Drive. Your content is saved there, so it’s
                        always yours. It stays private until you turn on a
                        view-only link for your site in Connect your site.
                    </p>
                </div>

                {createError ? (
                    <GoogleProblem
                        ref={createErrorRef}
                        error={createError}
                        retry={false}
                        note="Your answers are still here. Press Create project to try again."
                    />
                ) : null}

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <Button asChild variant="outline" size="lg">
                        <Link href="/projects">Cancel</Link>
                    </Button>
                    <Button type="submit" size="lg" disabled={busy}>
                        {busy ? 'Making your sheet…' : 'Create project'}
                    </Button>
                </div>
            </form>
        </div>
    );
}
