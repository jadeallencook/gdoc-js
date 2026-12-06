import { cn } from '@/lib/utils';

/** The gdoc.js mark: a page with three lines, the middle one a field being filled in. */
export function LogoMark({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            className={cn('size-7 shrink-0', className)}
        >
            <rect width="32" height="32" rx="8" className="fill-primary" />
            <rect
                x="8"
                y="9"
                width="16"
                height="3"
                rx="1.5"
                className="fill-primary-foreground"
            />
            <rect
                x="8"
                y="14.5"
                width="11"
                height="3"
                rx="1.5"
                className="fill-primary-foreground/70"
            />
            <rect
                x="8"
                y="20"
                width="14"
                height="3"
                rx="1.5"
                className="fill-primary-foreground"
            />
        </svg>
    );
}

export function Logo({ className }: { className?: string }) {
    return (
        <span className={cn('inline-flex items-center gap-2', className)}>
            <LogoMark />
            <span className="text-[1.05rem] font-semibold tracking-tight">
                gdoc<span className="text-muted-foreground">.js</span>
            </span>
        </span>
    );
}
