'use client';

import { LogOutIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';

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
                    <span
                        aria-hidden="true"
                        className="grid size-7 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong"
                    >
                        {session.name.slice(0, 1)}
                    </span>
                    <span className="hidden text-sm sm:inline">
                        {session.name}
                    </span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                    <span className="block font-medium text-foreground">
                        {session.name}
                    </span>
                    <span className="block text-muted-foreground">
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
                        signOut();
                        router.push('/');
                    }}
                >
                    <LogOutIcon aria-hidden="true" /> Sign out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
