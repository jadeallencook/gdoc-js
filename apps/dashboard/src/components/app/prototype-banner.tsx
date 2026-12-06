'use client';

import { useStore } from './store-provider';
import { toast } from 'sonner';

/** Says plainly that content is still a prototype, and lets you start the demo over. */
export function PrototypeBanner() {
    const store = useStore();
    return (
        <div className="border-b bg-muted/60 text-[0.8125rem] text-muted-foreground">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 sm:px-6">
                <p>
                    <span className="font-medium text-foreground">
                        Prototype.
                    </span>{' '}
                    You sign in with Google for real, but your content isn’t in
                    Google yet. Changes are saved in this browser only.
                </p>
                <button
                    type="button"
                    className="rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                    onClick={() => {
                        store.reset();
                        toast.success(
                            'The demo project is back to how it started.'
                        );
                    }}
                >
                    Reset the demo
                </button>
            </div>
        </div>
    );
}
