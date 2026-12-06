import {
    AlignLeftIcon,
    CalendarIcon,
    HashIcon,
    ImageIcon,
    LinkIcon,
    ListIcon,
    ToggleRightIcon,
    TypeIcon,
    type LucideIcon,
} from 'lucide-react';

import type { FieldKind } from '@/lib/content/model';

export const KIND_ICONS: Record<FieldKind, LucideIcon> = {
    text: TypeIcon,
    longText: AlignLeftIcon,
    image: ImageIcon,
    link: LinkIcon,
    date: CalendarIcon,
    boolean: ToggleRightIcon,
    number: HashIcon,
    select: ListIcon,
};

export function FieldKindIcon({
    kind,
    className,
}: {
    kind: FieldKind;
    className?: string;
}) {
    const Icon = KIND_ICONS[kind];
    return <Icon aria-hidden="true" className={className} />;
}
