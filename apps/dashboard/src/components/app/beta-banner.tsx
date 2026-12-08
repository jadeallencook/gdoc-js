/** Says plainly that this is an early version, and where the content goes. */
export function BetaBanner() {
    return (
        <div className="border-b bg-muted/60 text-[0.8125rem] text-muted-foreground">
            <p className="mx-auto max-w-6xl px-4 py-1.5 sm:px-6">
                <span className="font-medium text-foreground">
                    Early version.
                </span>{' '}
                Everything you make here is saved to Google Sheets in your own
                Drive.
            </p>
        </div>
    );
}
