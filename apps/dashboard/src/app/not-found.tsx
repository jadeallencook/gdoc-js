import Link from 'next/link';

import { Logo } from '@/components/app/logo';
import { Button } from '@/components/atoms/button';

export default function NotFound() {
    return (
        <main
            id="main"
            className="mx-auto flex max-w-md flex-1 flex-col items-start justify-center gap-4 px-4 py-16"
        >
            <Logo />
            <h1 className="text-2xl font-semibold">
                We couldn’t find that page
            </h1>
            <p className="text-muted-foreground">
                The link may be old, or the page moved.
            </p>
            <Button asChild>
                <Link href="/projects">Go to your projects</Link>
            </Button>
        </main>
    );
}
