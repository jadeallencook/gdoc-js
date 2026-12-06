import { EntryEditorScreen } from '@/components/screens/entry-editor-screen';

export default async function EntryPage({
    params,
}: PageProps<'/projects/[projectId]/types/[typeId]/entries/[entryId]'>) {
    const { typeId, entryId } = await params;
    return (
        <EntryEditorScreen key={entryId} typeId={typeId} entryId={entryId} />
    );
}
