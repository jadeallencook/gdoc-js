'use client';

import { createContext, useContext } from 'react';

import type { Project } from '@/lib/content/model';

export const ProjectContext = createContext<Project | null>(null);

/** The open project. Only inside `ProjectShell`. */
export function useProject(): Project {
    const project = useContext(ProjectContext);
    if (!project) throw new Error('useProject needs ProjectShell');
    return project;
}
