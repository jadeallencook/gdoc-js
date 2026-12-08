'use client';

import {
    CheckCircle2Icon,
    ExternalLinkIcon,
    EyeIcon,
    LockIcon,
    RocketIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';

import { CodeBlock } from '@/components/app/code-block';
import { GoogleProblem } from '@/components/app/google-problem';
import { PageHeader } from '@/components/app/page-header';
import { useProject } from '@/components/app/project-context';
import { useStore } from '@/components/app/store-provider';
import { Button } from '@/components/atoms/button';
import { Label } from '@/components/atoms/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/atoms/select';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/atoms/tabs';
import { useQuery } from '@/hooks/use-query';
import { sheetEditUrl, type Project } from '@/lib/content/model';
import { GoogleApiError } from '@/lib/google/api';
import {
    astroSnippet,
    htmlSnippet,
    nextSnippet,
    scriptTag,
} from '@/lib/content/snippets';

const NONE = '__none__';

function Step({
    n,
    title,
    children,
    id,
}: {
    n: number;
    title: string;
    children: React.ReactNode;
    id: string;
}) {
    return (
        <section
            aria-labelledby={id}
            className="grid gap-4 md:grid-cols-[2.5rem_1fr]"
        >
            <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong"
            >
                {n}
            </span>
            <div className="min-w-0">
                <h2 id={id} className="text-lg font-semibold">
                    <span className="sr-only">Step {n}: </span>
                    {title}
                </h2>
                <div className="mt-3">{children}</div>
            </div>
        </section>
    );
}

export function ConnectScreen() {
    const project = useProject();
    const uid = useId();
    const singles = project.types.filter((t) => t.mode === 'single');
    const [pageTypeId, setPageTypeId] = useState<string>(
        singles[0]?.id ?? NONE
    );
    const pageType = project.types.find((t) => t.id === pageTypeId);

    return (
        <>
            <PageHeader
                title="Connect your site"
                description="Your site reads your content straight from your Google Sheet. Pick how your site is built and copy the code."
            />

            <div className="mt-10 max-w-4xl space-y-12">
                <SharingStep project={project} id={`${uid}-s1`} />

                <Step n={2} id={`${uid}-s2`} title="Add it to your site">
                    <Tabs defaultValue="html">
                        <TabsList
                            aria-label="How your site is built"
                            className="h-auto"
                        >
                            <TabsTrigger value="html" className="min-h-9 px-3">
                                Plain HTML
                            </TabsTrigger>
                            <TabsTrigger value="astro" className="min-h-9 px-3">
                                Astro
                            </TabsTrigger>
                            <TabsTrigger value="next" className="min-h-9 px-3">
                                Next.js
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="html" className="mt-5 space-y-6">
                            <p className="text-[0.9375rem] text-muted-foreground">
                                No build step and no keys. Put the script tag at
                                the end of the page, then add the attributes to
                                your HTML. The words already in your HTML stay
                                as fallbacks, so visitors never see a blank
                                page.
                            </p>
                            {singles.length > 0 ? (
                                <div className="space-y-1.5">
                                    <Label htmlFor={`${uid}-page`}>
                                        What is this page mostly about?
                                    </Label>
                                    <Select
                                        value={pageTypeId}
                                        onValueChange={setPageTypeId}
                                    >
                                        <SelectTrigger
                                            id={`${uid}-page`}
                                            className="w-full sm:w-72"
                                            aria-describedby={`${uid}-page-hint`}
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {singles.map((t) => (
                                                <SelectItem
                                                    key={t.id}
                                                    value={t.id}
                                                >
                                                    {t.label}
                                                </SelectItem>
                                            ))}
                                            <SelectItem value={NONE}>
                                                Only lists
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <p
                                        id={`${uid}-page-hint`}
                                        className="text-sm text-muted-foreground"
                                    >
                                        The script tag reads it straight onto
                                        the page. Lists and other pages work
                                        either way.
                                    </p>
                                </div>
                            ) : null}
                            <CodeBlock
                                label="Script tag"
                                code={scriptTag(project, pageType)}
                            />
                            {project.types.map((type) => (
                                <div key={type.id} className="space-y-2">
                                    <h3 className="font-medium">
                                        {type.label}
                                    </h3>
                                    <CodeBlock
                                        label={`HTML for ${type.label}`}
                                        code={htmlSnippet(
                                            type,
                                            type.id === pageType?.id
                                        )}
                                    />
                                </div>
                            ))}
                        </TabsContent>

                        <TabsContent value="astro" className="mt-5 space-y-4">
                            <p className="text-[0.9375rem] text-muted-foreground">
                                Astro reads your sheet once when the site
                                builds, so pages load with no extra requests.
                                Press Publish to rebuild after you edit.
                            </p>
                            <p className="rounded-lg bg-muted p-3 text-sm">
                                The Astro loader ships with the next gdoc.js
                                release. This is how it will look.
                            </p>
                            <CodeBlock
                                label="Astro content config"
                                code={astroSnippet(project)}
                            />
                        </TabsContent>

                        <TabsContent value="next" className="mt-5 space-y-4">
                            <p className="text-[0.9375rem] text-muted-foreground">
                                Read rows at build time with{' '}
                                <code className="font-mono">fetchSheet</code>.
                                Each row comes back as an object with your field
                                names.
                            </p>
                            <CodeBlock
                                label="Next.js page"
                                code={nextSnippet(project)}
                            />
                        </TabsContent>
                    </Tabs>
                </Step>

                <Step n={3} id={`${uid}-s3`} title="Publish when you’re ready">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-2xl border bg-card p-5">
                            <EyeIcon
                                aria-hidden="true"
                                className="size-5 text-primary"
                            />
                            <h3 className="mt-3 font-medium">
                                Script tag sites
                            </h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Update on their own. Visitors see your changes
                                on their next visit.
                            </p>
                        </div>
                        <div className="rounded-2xl border bg-card p-5">
                            <RocketIcon
                                aria-hidden="true"
                                className="size-5 text-primary"
                            />
                            <h3 className="mt-3 font-medium">
                                Astro and Next.js sites
                            </h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Rebuild when you press Publish.{' '}
                                <Link
                                    href={`/projects/${project.id}/settings#publishing`}
                                    className="font-medium text-foreground underline underline-offset-4"
                                >
                                    Add your deploy hook
                                </Link>{' '}
                                to turn it on.
                            </p>
                        </div>
                    </div>
                </Step>
            </div>
        </>
    );
}

function SheetIdList({ sheetId }: { sheetId: string }) {
    return (
        <dl className="mt-4 grid gap-1 text-sm sm:grid-cols-[8rem_1fr]">
            <dt className="text-muted-foreground">Sheet ID</dt>
            <dd>
                <code className="font-mono text-[0.8125rem] break-all">
                    {sheetId}
                </code>
            </dd>
        </dl>
    );
}

function OpenSheetLink({ sheetId }: { sheetId: string }) {
    return (
        <a
            href={sheetEditUrl(sheetId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
        >
            open the sheet
            <span className="sr-only"> (opens in a new tab)</span>
            <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
        </a>
    );
}

/** Step 1: the sheet has to be readable by link before any snippet works. */
function SharingStep({ project, id }: { project: Project; id: string }) {
    const store = useStore();
    const sharing = useQuery((s) => s.getSharing(project.id), [project.id]);
    const [busy, setBusy] = useState(false);
    const [shareError, setShareError] = useState<unknown>(null);
    const errorRef = useRef<HTMLDivElement>(null);
    const shared = sharing.status === 'ready' && sharing.data === 'link';

    async function turnOn() {
        setBusy(true);
        setShareError(null);
        try {
            await store.shareByLink(project.id);
            toast.success('Your site can read your sheet now', {
                description:
                    'Anyone with the link can view. Only you can edit.',
            });
        } catch (error) {
            setShareError(error);
            requestAnimationFrame(() => errorRef.current?.focus());
        } finally {
            setBusy(false);
        }
    }

    const blocked =
        shareError instanceof GoogleApiError &&
        (shareError.problem === 'sharing-blocked' ||
            shareError.problem === 'forbidden');

    return (
        <Step
            n={1}
            id={id}
            title={
                shared
                    ? 'Your sheet is ready to read'
                    : 'Let your site read your sheet'
            }
        >
            {sharing.status === 'loading' ? (
                <p role="status" className="text-sm text-muted-foreground">
                    Checking who can see your sheet…
                </p>
            ) : sharing.status === 'error' ? (
                <GoogleProblem error={sharing.error} />
            ) : shared ? (
                <div className="rounded-2xl border bg-card p-5">
                    <p className="flex items-center gap-2 font-medium">
                        <CheckCircle2Icon
                            aria-hidden="true"
                            className="size-5 text-primary"
                        />
                        Anyone with the link can view
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Your site can read it with no keys or passwords. It also
                        means anyone who has the link can see everything in this
                        project. Keep private notes somewhere else. To turn it
                        off, <OpenSheetLink sheetId={project.sheetId} />, choose
                        Share, and set General access to Restricted. Your site
                        will stop showing your content until you turn it back
                        on.
                    </p>
                    <SheetIdList sheetId={project.sheetId} />
                </div>
            ) : (
                <div className="space-y-4 rounded-2xl border bg-card p-5">
                    <p className="flex items-center gap-2 font-medium">
                        <LockIcon
                            aria-hidden="true"
                            className="size-5 text-muted-foreground"
                        />
                        {sharing.data === 'unknown'
                            ? 'We couldn’t check who can see your sheet'
                            : 'Only you can see this sheet right now'}
                    </p>
                    <div className="space-y-2 text-sm text-muted-foreground">
                        <p>
                            Your site reads your content straight from Google,
                            so the sheet needs a view-only link. The button
                            below sets your sheet to “Anyone with the link can
                            view.”
                        </p>
                        <p>
                            That means anyone who has the link can see
                            everything in this project, including your field
                            names. They can’t edit it, and your sheet won’t show
                            up in searches. Only you can edit. Your deploy hook
                            is never in the sheet.
                        </p>
                    </div>
                    <Button type="button" onClick={turnOn} disabled={busy}>
                        {busy ? 'Turning it on…' : 'Turn on the view-only link'}
                    </Button>
                    {shareError ? (
                        <GoogleProblem
                            ref={errorRef}
                            error={shareError}
                            retry={false}
                        />
                    ) : null}
                    <p
                        className={
                            blocked
                                ? 'text-sm'
                                : 'text-sm text-muted-foreground'
                        }
                    >
                        You can also do it yourself:{' '}
                        <OpenSheetLink sheetId={project.sheetId} />, choose
                        Share, set General access to “Anyone with the link,” and
                        keep the role as Viewer.
                    </p>
                    <SheetIdList sheetId={project.sheetId} />
                </div>
            )}
        </Step>
    );
}
