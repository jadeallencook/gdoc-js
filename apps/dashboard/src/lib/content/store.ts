import type {
    ContentType,
    Entry,
    FieldValue,
    Project,
    ProjectSettings,
    ProjectSummary,
    PublishRecord,
    SharingState,
} from './model';

export type ProjectTemplate = 'starter' | 'blank';

export interface NewProjectInput {
    name: string;
    siteUrl: string;
    template: ProjectTemplate;
}

/**
 * Everything the screens need from storage. Signed-in people get
 * `SheetsContentStore`, which keeps each project in a Google Sheet in their
 * own Drive (straight from the browser, with the `drive.file` scope).
 * `LocalContentStore` (localStorage) is kept for tests.
 *
 * Every method is async because the real one talks to Google. Errors are
 * `GoogleApiError` or `DriveTokenError`; `describeProblem()` in
 * `lib/google/api.ts` turns them into plain words.
 */
export interface ContentStore {
    listProjects(): Promise<ProjectSummary[]>;
    getProject(projectId: string): Promise<Project | null>;
    /** Creates the Google Sheet, its tabs and `_gdoc`. Doesn't share it: that's `shareByLink`. */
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
    /** Asks the site's host to rebuild, through the deploy hook. */
    publish(projectId: string): Promise<PublishRecord>;

    /** Whether sites can read the sheet ("Anyone with the link can view"). */
    getSharing(projectId: string): Promise<SharingState>;
    /** Sets "Anyone with the link can view". Only call from a clear button. */
    shareByLink(projectId: string): Promise<void>;

    /** Forgets anything cached and tells open screens to read again. */
    refresh(): void;

    /** Called after any change, so open screens can reload. */
    subscribe(listener: () => void): () => void;
}
