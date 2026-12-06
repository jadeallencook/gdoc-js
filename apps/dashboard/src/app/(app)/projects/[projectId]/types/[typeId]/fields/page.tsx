import { TypeBuilderScreen } from '@/components/screens/type-builder-screen';

export default async function TypeFieldsPage({
    params,
}: PageProps<'/projects/[projectId]/types/[typeId]/fields'>) {
    const { typeId } = await params;
    return <TypeBuilderScreen key={typeId} typeId={typeId} />;
}
