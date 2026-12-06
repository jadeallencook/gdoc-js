import { TypeScreen } from '@/components/screens/type-screen';

export default async function TypePage({
    params,
}: PageProps<'/projects/[projectId]/types/[typeId]'>) {
    const { typeId } = await params;
    return <TypeScreen typeId={typeId} />;
}
