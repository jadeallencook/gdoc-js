import type {
    ContentType,
    Entry,
    FieldValue,
    Project,
    ProjectSettings,
    ProjectSummary,
    PublishRecord,
} from './model';

export type ProjectTemplate = 'starter' | 'blank';

export interface NewProjectInput {
    name: string;
    siteUrl: string;
    template: ProjectTemplate;
}

/**
 * Everything the screens need from storage. The prototype uses
 * `LocalContentStore` (localStorage). The real app adds a
 * `SheetsContentStore` that makes the same calls against the user's Google
 * Sheet (through our server, with the `drive.file` scope) and keeps
 * settings like the deploy hook in our own database.
 *
 * Every method is async because the real one talks to Google.
 */
export interface ContentStore {
    listProjects(): Promise<ProjectSummary[]>;
    getProject(projectId: string): Promise<Project | null>;
    /** Real store: creates the Google Sheet, its tabs and `_gdoc`, and shares it by link. */
    createProject(input: NewProjectInput): Promise<Project>;
    updateProject(
        projectId: string,
        patch: Partial<Pick<Project, 'name' | 'siteUrl'>>
    ): Promise<Project>;
    /** Forgets the project in the dashboard. The Google Sheet stays in their Drive. */
    removeProject(projectId: string): Promise<void>;

    /** Creates or updates a content type and its fields (tab, header row, `_gdoc`). */
    saveContentType(projectId: string, type: ContentType): Promise<ContentType>;
    deleteContentType(projectId: string, typeId: string): Promise<void>;

    listEntries(projectId: string, typeId: string): Promise<Entry[]>;
    saveEntry(
        projectId: string,
        typeId: string,
        entry: { id?: string; values: Record<string, FieldValue> }
    ): Promise<Entry>;
    deleteEntry(
        projectId: string,
        typeId: string,
        entryId: string
    ): Promise<void>;
    /** Moves an entry one place up (-1) or down (1). Row order is site order. */
    moveEntry(
        projectId: string,
        typeId: string,
        entryId: string,
        by: -1 | 1
    ): Promise<void>;

    getSettings(projectId: string): Promise<ProjectSettings>;
    saveSettings(
        projectId: string,
        patch: Pick<ProjectSettings, 'deployHookUrl'>
    ): Promise<ProjectSettings>;
    /** Real store: our server POSTs to the deploy hook. */
    publish(projectId: string): Promise<PublishRecord>;

    /** Called after any change, so open screens can reload. */
    subscribe(listener: () => void): () => void;
}
