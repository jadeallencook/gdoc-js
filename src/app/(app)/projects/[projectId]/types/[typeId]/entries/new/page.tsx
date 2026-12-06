import { EntryEditorScreen } from '@/components/screens/entry-editor-screen';

export default async function NewEntryPage({
    params,
}: PageProps<'/projects/[projectId]/types/[typeId]/entries/new'>) {
    const { typeId } = await params;
    return <EntryEditorScreen typeId={typeId} />;
}
