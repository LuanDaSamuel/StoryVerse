/**
 * Minimal, server-side representation of StoryVerse's persisted ProjectData.
 * Keep aligned with StoryVerse-main/types.ts. Content is HTML, as in the app.
 */

export interface Chapter {
  id: string;
  title: string;
  content: string;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
  history: Array<{ timestamp: string; content: string }>;
}

export interface NovelSketch {
  id: string;
  title: string;
  content: string;
  wordCount: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Novel {
  id: string;
  title: string;
  description: string;
  tags: string[];
  chapters: Chapter[];
  sketches: NovelSketch[];
  createdAt: string;
}

export interface StoryIdea {
  id: string;
  title: string;
  synopsis: string;
  wordCount: number;
  tags: string[];
  status: "Seedling" | "Developing" | "Archived";
  folderId?: string;
  visitCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectData {
  novels: Novel[];
  ideaFolders: Array<{ id: string; name: string; createdAt: string }>;
  storyIdeas: StoryIdea[];
}

/**
 * Implement this interface with the authenticated user's Google Drive appData
 * file. The adapter must enforce per-user authorization before every operation.
 */
export interface StoryVerseRepository {
  readProject(): Promise<ProjectData>;
  writeProject(next: ProjectData): Promise<void>;
}
