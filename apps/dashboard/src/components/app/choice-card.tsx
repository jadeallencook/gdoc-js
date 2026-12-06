import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A radio button shaped like a card. Native input, so keyboard and screen readers just work. */
export function ChoiceCard({
    name,
    value,
    checked,
    onChange,
    title,
    description,
    icon,
    className,
}: {
    name: string;
    value: string;
    checked: boolean;
    onChange: (value: string) => void;
    title: string;
    description: ReactNode;
    icon?: ReactNode;
    className?: string;
}) {
    return (
        <label
            className={cn(
                'relative flex cursor-pointer gap-3 rounded-xl border border-control/50 bg-card p-4 transition-colors hover:border-control has-checked:border-primary has-checked:bg-brand-soft/60 has-focus-visible:ring-3 has-focus-visible:ring-ring',
                className
            )}
        >
            <input
                type="radio"
                name={name}
                value={value}
                checked={checked}
                onChange={() => onChange(value)}
                className="mt-0.5 size-4 shrink-0 accent-primary focus:outline-none"
            />
            <span className="min-w-0">
                <span className="flex items-center gap-2 font-medium">
                    {icon}
                    {title}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                    {description}
                </span>
            </span>
        </label>
    );
}
