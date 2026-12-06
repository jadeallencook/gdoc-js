import type { Metadata } from 'next';

import { ProjectsScreen } from '@/components/screens/projects-screen';

export const metadata: Metadata = { title: 'Your projects' };

export default function ProjectsPage() {
    return <ProjectsScreen />;
}
