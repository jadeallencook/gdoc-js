'use client';

import { LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/atoms/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/atoms/dropdown-menu';
import { signOut, type Session } from '@/lib/session';

export function AccountMenu({ session }: { session: Session }) {
    const { theme, setTheme } = useTheme();
    const router = useRouter();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="ghost"
                    className="gap-2 pr-2 pl-1.5"
                    aria-label={`Account: ${session.name}`}
                >
                    <Avatar session={session} />
                    <span className="hidden max-w-40 truncate text-sm sm:inline">
                        {session.name}
                    </span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                    <span className="block font-medium wrap-anywhere text-foreground">
                        {session.name}
                    </span>
                    <span className="block wrap-anywhere text-muted-foreground">
                        {session.email}
                    </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                    Theme
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup
                    value={theme ?? 'system'}
                    onValueChange={setTheme}
                >
                    <DropdownMenuRadioItem value="light">
                        <SunIcon aria-hidden="true" /> Light
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark">
                        <MoonIcon aria-hidden="true" /> Dark
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="system">
                        <MonitorIcon aria-hidden="true" /> Match my device
                    </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={() => {
                        signOut().then(
                            () => router.push('/'),
                            (error: unknown) => {
                                console.error(error);
                                toast.error(
                                    'We couldn’t sign you out. Please try again.'
                                );
                            }
                        );
                    }}
                >
                    <LogOutIcon aria-hidden="true" /> Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** Their Google photo, or the first letter of their name if there's none or it won't load. */
function Avatar({ session }: { session: Session }) {
    const [failed, setFailed] = useState(false);
    if (session.photoUrl && !failed) {
        return (
            // A plain img: Google's photo URLs are already sized, and next/image
            // would need a remote pattern for them.
            // eslint-disable-next-line @next/next/no-img-element
            <img
                src={session.photoUrl}
                alt=""
                width={28}
                height={28}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className="size-7 shrink-0 rounded-full bg-muted object-cover"
            />
        );
    }
    return (
        <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong"
        >
            {session.name.slice(0, 1).toUpperCase()}
        </span>
    );
}
