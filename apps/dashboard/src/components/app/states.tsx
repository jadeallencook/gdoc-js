import type { ReactNode } from 'react';
import Link from 'next/link';

import { Button } from '@/components/atoms/button';
import { Skeleton } from '@/components/atoms/skeleton';

export function LoadingBlock({ label = 'Loading' }: { label?: string }) {
    return (
        <div role="status" aria-label={label} className="space-y-3">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-80 max-w-full" />
            <div className="grid gap-3 pt-4 sm:grid-cols-2">
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
            </div>
        </div>
    );
}

export function EmptyState({
    icon,
    title,
    children,
    action,
}: {
    icon?: ReactNode;
    title: string;
    children?: ReactNode;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-control/50 px-6 py-12 text-center">
            {icon ? (
                <div className="mb-4 grid size-12 place-items-center rounded-xl bg-brand-soft text-brand-strong [&_svg]:size-6">
                    {icon}
                </div>
            ) : null}
            <h2 className="text-lg font-semibold">{title}</h2>
            {children ? (
                <div className="mt-1.5 max-w-md text-sm text-muted-foreground">
                    {children}
                </div>
            ) : null}
            {action ? <div className="mt-5">{action}</div> : null}
        </div>
    );
}

export function NotFoundPanel({
    what,
    backHref,
    backLabel,
}: {
    what: string;
    backHref: string;
    backLabel: string;
}) {
    return (
        <EmptyState
            title={`We couldn't find that ${what}`}
            action={
                <Button asChild variant="outline">
                    <Link href={backHref}>{backLabel}</Link>
                </Button>
            }
        >
            It may have been deleted, or the link is out of date.
        </EmptyState>
    );
}
