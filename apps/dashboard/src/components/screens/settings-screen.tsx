'use client';

import { CheckCircle2Icon, ExternalLinkIcon, XCircleIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { GoogleProblem, toastProblem } from '@/components/app/google-problem';
import { PageHeader } from '@/components/app/page-header';
import { useProject } from '@/components/app/project-context';
import { PublishButton } from '@/components/app/publish-button';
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
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { useQuery } from '@/hooks/use-query';
import {
    sheetEditUrl,
    type Project,
    type ProjectSettings,
} from '@/lib/content/model';
import { deployHookProblem } from '@/lib/content/validate';
import { whenEdited } from '@/lib/format';

function Section({
    id,
    title,
    description,
    children,
}: {
    id: string;
    title: string;
    description: ReactNode;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            aria-labelledby={`${id}-title`}
            className="grid scroll-mt-6 gap-6 lg:grid-cols-[16rem_1fr]"
        >
            <div>
                <h2 id={`${id}-title`} className="font-semibold">
                    {title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    {description}
                </p>
            </div>
            <div className="min-w-0 rounded-2xl border bg-card p-5 sm:p-6">
                {children}
            </div>
        </section>
    );
}

export function SettingsScreen() {
    const project = useProject();
    const settings = useQuery((s) => s.getSettings(project.id), [project.id]);

    return (
        <>
            <PageHeader title="Settings" />
            <div className="mt-8 space-y-10">
                <DetailsSection project={project} />
                {settings.status === 'ready' ? (
                    <PublishingSection
                        projectId={project.id}
                        settings={settings.data}
                    />
                ) : settings.status === 'error' ? (
                    <GoogleProblem error={settings.error} />
                ) : null}
                <SheetSection project={project} />
                <RemoveSection project={project} />
            </div>
        </>
    );
}

function DetailsSection({ project }: { project: Project }) {
    const store = useStore();
    const uid = useId();
    const [name, setName] = useState(project.name);
    const [siteUrl, setSiteUrl] = useState(project.siteUrl);
    const [error, setError] = useState('');
    const [saveError, setSaveError] = useState<unknown>(null);
    const [busy, setBusy] = useState(false);
    const dirty = name !== project.name || siteUrl !== project.siteUrl;

    return (
        <Section
            id="details"
            title="Project"
            description="How this project shows up in your dashboard."
        >
            <form
                noValidate
                className="space-y-5"
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (!name.trim())
                        return setError('Give your project a name.');
                    setError('');
                    setSaveError(null);
                    setBusy(true);
                    try {
                        await store.updateProject(project.id, {
                            name: name.trim(),
                            siteUrl: siteUrl.trim(),
                        });
                        toast.success('Project saved', {
                            description:
                                'Your Google Sheet has the new name too.',
                        });
                    } catch (problem) {
                        setSaveError(problem);
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                <div className="space-y-1.5">
                    <Label htmlFor={`${uid}-name`}>Name</Label>
                    <Input
                        id={`${uid}-name`}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                            error ? `${uid}-name-error` : undefined
                        }
                    />
                    {error ? (
                        <p
                            id={`${uid}-name-error`}
                            className="text-sm font-medium text-destructive"
                        >
                            {error}
                        </p>
                    ) : null}
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor={`${uid}-url`}>Site address</Label>
                    <Input
                        id={`${uid}-url`}
                        type="url"
                        inputMode="url"
                        value={siteUrl}
                        placeholder="https://"
                        onChange={(e) => setSiteUrl(e.target.value)}
                    />
                </div>
                {saveError ? (
                    <GoogleProblem
                        error={saveError}
                        retry={false}
                        note="Your changes are still here."
                    />
                ) : null}
                <Button
                    type="submit"
                    variant="outline"
                    disabled={!dirty || busy}
                >
                    {busy ? 'Saving…' : 'Save project'}
                </Button>
            </form>
        </Section>
    );
}

function PublishingSection({
    projectId,
    settings,
}: {
    projectId: string;
    settings: ProjectSettings;
}) {
    const store = useStore();
    const uid = useId();
    const [hook, setHook] = useState(settings.deployHookUrl);
    const [error, setError] = useState('');
    const [saveError, setSaveError] = useState<unknown>(null);
    const [busy, setBusy] = useState(false);
    const dirty = hook.trim() !== settings.deployHookUrl;

    return (
        <Section
            id="publishing"
            title="Publishing"
            description="For sites that build ahead of time, like Astro or Next.js. Publish tells your host to rebuild."
        >
            <form
                noValidate
                className="space-y-5"
                onSubmit={async (e) => {
                    e.preventDefault();
                    const value = hook.trim();
                    const problem = deployHookProblem(value);
                    if (problem) {
                        setError(problem);
                        return;
                    }
                    setError('');
                    setSaveError(null);
                    setBusy(true);
                    try {
                        await store.saveSettings(projectId, {
                            deployHookUrl: value,
                        });
                        toast.success(
                            value ? 'Deploy hook saved' : 'Deploy hook removed'
                        );
                    } catch (problem) {
                        setSaveError(problem);
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                <div className="space-y-1.5">
                    <Label htmlFor={`${uid}-hook`}>Deploy hook</Label>
                    <Input
                        id={`${uid}-hook`}
                        type="url"
                        inputMode="url"
                        value={hook}
                        placeholder="https://api.vercel.com/v1/integrations/deploy/…"
                        onChange={(e) => setHook(e.target.value)}
                        aria-invalid={Boolean(error)}
                        aria-describedby={`${uid}-hook-hint${error ? ` ${uid}-hook-error` : ''}`}
                        className="font-mono text-[0.8125rem]"
                        spellCheck={false}
                    />
                    <p
                        id={`${uid}-hook-hint`}
                        className="text-sm text-muted-foreground"
                    >
                        On Vercel: project Settings &gt; Git &gt; Deploy Hooks.
                        Netlify and Cloudflare Pages have one too. We save it in
                        your Google Drive as a private gdoc.js setting on the
                        file, not in the sheet, so people who can view your
                        sheet can’t see it.
                    </p>
                    {error ? (
                        <p
                            id={`${uid}-hook-error`}
                            className="text-sm font-medium text-destructive"
                        >
                            {error}
                        </p>
                    ) : null}
                </div>
                {saveError ? (
                    <GoogleProblem
                        error={saveError}
                        retry={false}
                        note="Your deploy hook is still in the box."
                    />
                ) : null}
                <div className="flex flex-wrap gap-3">
                    <Button
                        type="submit"
                        variant="outline"
                        disabled={!dirty || busy}
                    >
                        {busy ? 'Saving…' : 'Save deploy hook'}
                    </Button>
                    {settings.deployHookUrl && !dirty ? (
                        <PublishButton projectId={projectId} />
                    ) : null}
                </div>
            </form>

            <div className="mt-6 border-t pt-5">
                <h3 className="text-sm font-medium">
                    Recent publishes from this browser
                </h3>
                {settings.publishes.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                        Nothing published yet.
                    </p>
                ) : (
                    <ul className="mt-3 space-y-2.5">
                        {settings.publishes.map((p) => (
                            <li
                                key={p.at}
                                className="flex items-start gap-2.5 text-sm"
                            >
                                {p.ok ? (
                                    <CheckCircle2Icon
                                        aria-hidden="true"
                                        className="mt-0.5 size-4 shrink-0 text-primary"
                                    />
                                ) : (
                                    <XCircleIcon
                                        aria-hidden="true"
                                        className="mt-0.5 size-4 shrink-0 text-destructive"
                                    />
                                )}
                                <span>
                                    <span className="sr-only">
                                        {p.ok ? 'Worked: ' : 'Failed: '}
                                    </span>
                                    {p.message}{' '}
                                    <span className="text-muted-foreground">
                                        {whenEdited(p.at)}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </Section>
    );
}

function SheetSection({ project }: { project: Project }) {
    const sharing = useQuery((s) => s.getSharing(project.id), [project.id]);
    return (
        <Section
            id="sheet"
            title="Your Google Sheet"
            description="Everything in this project lives here, in your own Drive."
        >
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted-foreground">Name</dt>
                <dd>{project.name} (gdoc.js)</dd>
                <dt className="text-muted-foreground">Sharing</dt>
                <dd>
                    {sharing.status === 'loading'
                        ? 'Checking…'
                        : sharing.status === 'error' ||
                            sharing.data === 'unknown'
                          ? 'We couldn’t check just now.'
                          : sharing.data === 'link'
                            ? 'Anyone with the link can view. Only you can edit.'
                            : 'Only you. Your site can’t read it yet: turn on the view-only link in Connect your site.'}
                </dd>
                <dt className="text-muted-foreground">Sheet ID</dt>
                <dd>
                    <code className="font-mono text-[0.8125rem] break-all">
                        {project.sheetId}
                    </code>
                </dd>
            </dl>
            <Button asChild variant="outline" className="mt-5">
                <a
                    href={sheetEditUrl(project.sheetId)}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Open in Google Sheets
                    <span className="sr-only"> (opens in a new tab)</span>{' '}
                    <ExternalLinkIcon aria-hidden="true" />
                </a>
            </Button>
        </Section>
    );
}

function RemoveSection({ project }: { project: Project }) {
    const store = useStore();
    const router = useRouter();
    return (
        <Section
            id="remove"
            title="Remove from gdoc.js"
            description="Stop managing this site here. Your sheet and your site keep working."
        >
            <p className="text-sm">
                Your Google Sheet stays in your Drive with all your content.
                Your site keeps reading it, and you can keep editing it in
                Google Sheets.
            </p>
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="mt-5">
                        Remove {project.name}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Remove {project.name}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            It leaves your dashboard. The Google Sheet stays in
                            your Drive, and your site keeps working.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={async () => {
                                try {
                                    await store.removeProject(project.id);
                                } catch (problem) {
                                    toastProblem(problem, store);
                                    return;
                                }
                                toast.success(
                                    `${project.name} removed. Your sheet is still in your Drive.`
                                );
                                router.push('/projects');
                            }}
                        >
                            Remove
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Section>
    );
}
