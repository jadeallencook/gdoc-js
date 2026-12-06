'use client';

import { useProject } from '@/components/app/project-context';
import { NotFoundPanel } from '@/components/app/states';

import { EntriesScreen } from './entries-screen';
import { EntryEditorScreen } from './entry-editor-screen';

/** A list type shows its entries; a single type opens straight into its form. */
export function TypeScreen({ typeId }: { typeId: string }) {
    const project = useProject();
    const type = project.types.find((t) => t.id === typeId);
    if (!type)
        return (
            <NotFoundPanel
                what="content type"
                backHref={`/projects/${project.id}`}
                backLabel="Back to content"
            />
        );
    return type.mode === 'single' ? (
        <EntryEditorScreen typeId={typeId} single />
    ) : (
        <EntriesScreen typeId={typeId} />
    );
}
