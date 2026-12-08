'use client';

import { RocketIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/atoms/button';
import { useQuery } from '@/hooks/use-query';

import { toastProblem } from './google-problem';
import { useStore } from './store-provider';

/** Fires the site's deploy hook. Without one, it points to Settings. */
export function PublishButton({
    projectId,
    size = 'default',
}: {
    projectId: string;
    size?: 'default' | 'lg';
}) {
    const store = useStore();
    const settings = useQuery((s) => s.getSettings(projectId), [projectId]);
    const [busy, setBusy] = useState(false);

    if (settings.status === 'ready' && !settings.data.deployHookUrl) {
        return (
            <Button asChild variant="outline" size={size}>
                <Link href={`/projects/${projectId}/settings#publishing`}>
                    <RocketIcon aria-hidden="true" /> Set up publishing
                </Link>
            </Button>
        );
    }

    return (
        <Button
            size={size}
            disabled={busy || settings.status !== 'ready'}
            onClick={async () => {
                setBusy(true);
                let result;
                try {
                    result = await store.publish(projectId);
                } catch (error) {
                    toastProblem(error, store);
                    return;
                } finally {
                    setBusy(false);
                }
                if (result.ok)
                    toast.success('Sent to your host', {
                        description: `${result.message} Your host usually has it live in a minute or two.`,
                    });
                else
                    toast.error('Couldn’t publish', {
                        description: result.message,
                    });
            }}
        >
            <RocketIcon aria-hidden="true" />
            {busy ? 'Publishing…' : 'Publish'}
        </Button>
    );
}
