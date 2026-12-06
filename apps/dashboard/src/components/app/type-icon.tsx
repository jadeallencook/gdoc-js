import { FileTextIcon, ListIcon } from 'lucide-react';

import type { TypeMode } from '@/lib/content/model';
import { cn } from '@/lib/utils';

export const MODE_LABELS: Record<TypeMode, string> = {
    single: 'One page',
    collection: 'List',
};

export function TypeIcon({
    mode,
    className,
}: {
    mode: TypeMode;
    className?: string;
}) {
    const Icon = mode === 'single' ? FileTextIcon : ListIcon;
    return (
        <span
            aria-hidden="true"
            className={cn(
                'grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong',
                className
            )}
        >
            <Icon className="size-5" />
        </span>
    );
}
