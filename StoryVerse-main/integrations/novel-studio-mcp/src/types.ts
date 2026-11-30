/**
 * Server-side types matching StoryVerse-main/types.ts.
 * Keep this persisted shape complete: writes must preserve settings, goals,
 * dictionary data, and every content collection in the canonical JSON project.
 */
export type Theme = "dark" | "book";
export type Language = "en" | "vi" | "fi" | "sv";
export type WritingMode = "standard" | "book-note";
export type StoryIdeaStatus = "Seedling" | "Developing" | "Archived";

export interface ChapterHistory {
  timestamp: string;
  content: string;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
  history: ChapterHistory[];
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
  coverImage?: string;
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
  status: StoryIdeaStatus;
  folderId?: string;
  visitCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaFolder {
  id: string;
  name: string;
  createdAt: string;
}

export interface DailyGoal {
  target: number;
  current: number;
  lastUpdated: string;
}

/** Complete serialized StoryVerse ProjectData shape. */
export interface ProjectData {
  settings: {
    theme: Theme;
    baseFontSize: number;
    language: Language;
    writingMode: WritingMode;
  };
  dailyGoal: DailyGoal;
  userDictionary: string[];
  novels: Novel[];
  ideaFolders: IdeaFolder[];
  storyIdeas: StoryIdea[];
}

/**
 * Implement this interface with the authenticated user's Google Drive appData
 * file. readProject must return the complete canonical document; writeProject
 * must preserve the complete shape and use revision/conflict checks.
 */
export interface StoryVerseRepository {
  readProject(): Promise<ProjectData>;
  writeProject(next: ProjectData): Promise<void>;
}
