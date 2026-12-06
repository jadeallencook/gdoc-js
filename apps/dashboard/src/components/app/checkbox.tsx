/** A native checkbox with its label. Native so it works everywhere with no script. */
export function Checkbox({
    id,
    checked,
    onChange,
    label,
}: {
    id: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
}) {
    return (
        <div className="flex items-start gap-2.5 pt-1">
            <input
                id={id}
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded accent-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            />
            <label htmlFor={id} className="text-sm">
                {label}
            </label>
        </div>
    );
}
