import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function PageHeader({
    title,
    description,
    actions,
    eyebrow,
    className,
}: {
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    eyebrow?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-wrap items-end justify-between gap-x-6 gap-y-4',
                className
            )}
        >
            <div className="max-w-2xl min-w-0">
                {eyebrow ? (
                    <div className="mb-1.5 text-sm text-muted-foreground">
                        {eyebrow}
                    </div>
                ) : null}
                <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]">
                    {title}
                </h1>
                {description ? (
                    <p className="mt-2 text-[0.9375rem] text-pretty text-muted-foreground">
                        {description}
                    </p>
                ) : null}
            </div>
            {actions ? (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            ) : null}
        </div>
    );
}
