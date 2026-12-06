'use client';

import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/atoms/button';

export function CodeBlock({ code, label }: { code: string; label: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <figure className="overflow-hidden rounded-xl border bg-[oklch(0.2_0.01_160)] text-[oklch(0.94_0.01_95)] dark:bg-[oklch(0.12_0.006_160)]">
            <figcaption className="flex items-center justify-between gap-2 border-b border-white/10 py-1.5 pr-1.5 pl-4 text-xs text-[oklch(0.8_0.01_160)]">
                <span>{label}</span>
                <Button
                    size="sm"
                    variant="ghost"
                    className="text-[oklch(0.94_0.01_95)] hover:bg-white/10 hover:text-white focus-visible:ring-[oklch(0.8_0.13_158)]"
                    onClick={async () => {
                        try {
                            await navigator.clipboard.writeText(code);
                        } catch {
                            // Clipboard can be blocked; the code is still selectable.
                        }
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                    }}
                >
                    {copied ? (
                        <CheckIcon aria-hidden="true" />
                    ) : (
                        <CopyIcon aria-hidden="true" />
                    )}
                    {copied ? 'Copied' : 'Copy'}
                    <span className="sr-only">{` ${label}`}</span>
                </Button>
            </figcaption>
            <pre
                tabIndex={0}
                aria-label={label}
                className="overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
            >
                <code>{code}</code>
            </pre>
            <span className="sr-only" role="status">
                {copied ? `${label} copied` : ''}
            </span>
        </figure>
    );
}
