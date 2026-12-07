import type {
    ContentType,
    Entry,
    Project,
    ProjectSettings,
    ProjectSummary,
    PublishRecord,
    SharingState,
} from './model';
import { BLOG_POSTS, HOMEPAGE, seedProject } from './seed';
import type { ContentStore, NewProjectInput } from './store';
import { newId, toKey, uniqueKey } from './keys';

export { newId };

/**
 * The prototype's store: everything in one localStorage record. No
 * network calls. A short delay stands in for Google's round trip so
 * loading states are real.
 *
 * Signed-in people use `SheetsContentStore` (their own Google Drive). This
 * one is kept for tests and as a reference for how the screens expect a
 * store to behave.
 */

interface Db {
    version: 1;
    projects: Project[];
    entries: Record<string, Record<string, Entry[]>>;
    settings: Record<string, ProjectSettings>;
}

const STORAGE_KEY = 'gdoc-dashboard:db:v1';

function seedDb(): Db {
    const { project, entries, settings } = seedProject();
    return {
        version: 1,
        projects: [project],
        entries: { [project.id]: entries },
        settings: { [project.id]: settings },
    };
}

function freshType(type: ContentType): ContentType {
    return {
        ...type,
        id: newId('type'),
        fields: type.fields.map((f) => ({ ...f, id: newId('field') })),
    };
}

export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

export class LocalContentStore implements ContentStore {
    private listeners = new Set<() => void>();
    private cache: Db | null = null;

    constructor(
        private storage: StorageLike,
        private delayMs = 120
    ) {}

    private wait<T>(value: T): Promise<T> {
        if (this.delayMs <= 0) return Promise.resolve(value);
        return new Promise((resolve) =>
            setTimeout(() => resolve(value), this.delayMs)
        );
    }

    private read(): Db {
        if (this.cache) return this.cache;
        const raw = this.storage.getItem(STORAGE_KEY);
        let db: Db | null = null;
        if (raw) {
            try {
                const parsed = JSON.parse(raw) as Db;
                if (parsed.version === 1) db = parsed;
            } catch {
                db = null;
            }
        }
        this.cache = db ?? seedDb();
        return this.cache;
    }

    private write(db: Db): void {
        this.cache = db;
        this.storage.setItem(STORAGE_KEY, JSON.stringify(db));
        for (const listener of this.listeners) listener();
    }

    private project(db: Db, projectId: string): Project {
        const project = db.projects.find((p) => p.id === projectId);
        if (!project) throw new Error(`No project ${projectId}`);
        return project;
    }

    private touch(project: Project): void {
        project.updatedAt = new Date().toISOString();
    }

    /** Starts over with the demo project. */
    reset(): void {
        this.storage.removeItem(STORAGE_KEY);
        this.cache = null;
        this.write(this.read());
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    refresh(): void {
        this.cache = null;
        for (const listener of this.listeners) listener();
    }

    /** The prototype has no real sheet, so it's always "shared". */
    async getSharing(): Promise<SharingState> {
        return this.wait('link');
    }

    async shareByLink(): Promise<void> {
        return this.wait(undefined);
    }

    async listProjects(): Promise<ProjectSummary[]> {
        const db = this.read();
        const summaries = db.projects
            .map((p) => ({
                id: p.id,
                name: p.name,
                siteUrl: p.siteUrl,
                typeCount: p.types.length,
                entryCount: Object.values(db.entries[p.id] ?? {}).reduce(
                    (sum, list) => sum + list.length,
                    0
                ),
                updatedAt: p.updatedAt,
            }))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        return this.wait(summaries);
    }

    async getProject(projectId: string): Promise<Project | null> {
        const project = this.read().projects.find((p) => p.id === projectId);
        return this.wait(project ? structuredClone(project) : null);
    }

    async createProject(input: NewProjectInput): Promise<Project> {
        const db = this.read();
        const now = new Date().toISOString();
        const id = uniqueKey(
            toKey(input.name, 'site').replace(/_/g, '-'),
            db.projects.map((p) => p.id)
        );
        const project: Project = {
            id,
            name: input.name.trim(),
            siteUrl: input.siteUrl.trim(),
            sheetId: `1Prototype${newId('sheet').replace('_', '')}`,
            types:
                input.template === 'starter'
                    ? [freshType(HOMEPAGE), freshType(BLOG_POSTS)]
                    : [],
            createdAt: now,
            updatedAt: now,
        };
        db.projects.push(project);
        db.entries[id] = {};
        db.settings[id] = { deployHookUrl: '', publishes: [] };
        this.write(db);
        return this.wait(structuredClone(project));
    }

    async updateProject(
        projectId: string,
        patch: Partial<Pick<Project, 'name' | 'siteUrl'>>
    ): Promise<Project> {
        const db = this.read();
        const project = this.project(db, projectId);
        Object.assign(project, patch);
        this.touch(project);
        this.write(db);
        return this.wait(structuredClone(project));
    }

    async removeProject(projectId: string): Promise<void> {
        const db = this.read();
        db.projects = db.projects.filter((p) => p.id !== projectId);
        delete db.entries[projectId];
        delete db.settings[projectId];
        this.write(db);
        return this.wait(undefined);
    }

    async saveContentType(
        projectId: string,
        type: ContentType
    ): Promise<ContentType> {
        const db = this.read();
        const project = this.project(db, projectId);
        const index = project.types.findIndex((t) => t.id === type.id);
        const saved = structuredClone(type);
        if (index === -1) project.types.push(saved);
        else project.types[index] = saved;
        this.touch(project);
        this.write(db);
        return this.wait(structuredClone(saved));
    }

    async deleteContentType(projectId: string, typeId: string): Promise<void> {
        const db = this.read();
        const project = this.project(db, projectId);
        project.types = project.types.filter((t) => t.id !== typeId);
        delete db.entries[projectId]?.[typeId];
        this.touch(project);
        this.write(db);
        return this.wait(undefined);
    }

    async listEntries(projectId: string, typeId: string): Promise<Entry[]> {
        const list = this.read().entries[projectId]?.[typeId] ?? [];
        return this.wait(structuredClone(list));
    }

    async saveEntry(
        projectId: string,
        typeId: string,
        input: { id?: string; values: Entry['values'] }
    ): Promise<Entry> {
        const db = this.read();
        const project = this.project(db, projectId);
        const byType = (db.entries[projectId] ??= {});
        const list = (byType[typeId] ??= []);
        const entry: Entry = {
            id: input.id ?? newId('entry'),
            values: structuredClone(input.values),
            updatedAt: new Date().toISOString(),
        };
        const index = list.findIndex((e) => e.id === entry.id);
        // New entries go to the top: newest first is what most lists want.
        if (index === -1) list.unshift(entry);
        else list[index] = entry;
        this.touch(project);
        this.write(db);
        return this.wait(structuredClone(entry));
    }

    async deleteEntry(
        projectId: string,
        typeId: string,
        entryId: string
    ): Promise<void> {
        const db = this.read();
        const project = this.project(db, projectId);
        const byType = db.entries[projectId] ?? {};
        byType[typeId] = (byType[typeId] ?? []).filter((e) => e.id !== entryId);
        this.touch(project);
        this.write(db);
        return this.wait(undefined);
    }

    async moveEntry(
        projectId: string,
        typeId: string,
        entryId: string,
        by: -1 | 1
    ): Promise<void> {
        const db = this.read();
        const list = db.entries[projectId]?.[typeId] ?? [];
        const from = list.findIndex((e) => e.id === entryId);
        const to = from + by;
        if (from === -1 || to < 0 || to >= list.length)
            return this.wait(undefined);
        const [moved] = list.splice(from, 1);
        list.splice(to, 0, moved!);
        this.touch(this.project(db, projectId));
        this.write(db);
        return this.wait(undefined);
    }

    async getSettings(projectId: string): Promise<ProjectSettings> {
        const settings = this.read().settings[projectId] ?? {
            deployHookUrl: '',
            publishes: [],
        };
        return this.wait(structuredClone(settings));
    }

    async saveSettings(
        projectId: string,
        patch: Pick<ProjectSettings, 'deployHookUrl'>
    ): Promise<ProjectSettings> {
        const db = this.read();
        const settings = (db.settings[projectId] ??= {
            deployHookUrl: '',
            publishes: [],
        });
        settings.deployHookUrl = patch.deployHookUrl.trim();
        this.write(db);
        return this.wait(structuredClone(settings));
    }

    async publish(projectId: string): Promise<PublishRecord> {
        // Pretend to call the hook. The real server POSTs to it.
        await new Promise((resolve) => setTimeout(resolve, this.delayMs * 8));
        const db = this.read();
        const settings = (db.settings[projectId] ??= {
            deployHookUrl: '',
            publishes: [],
        });
        const record: PublishRecord = settings.deployHookUrl
            ? {
                  at: new Date().toISOString(),
                  ok: true,
                  message: 'Your host started a new build.',
              }
            : {
                  at: new Date().toISOString(),
                  ok: false,
                  message: 'Add a deploy hook first.',
              };
        settings.publishes = [record, ...settings.publishes].slice(0, 10);
        this.write(db);
        return record;
    }
}
