import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Chapter, Novel, NovelSketch, ProjectData, StoryVerseRepository, StoryIdea } from "./types.js";

const text = (value: string) => value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const includes = (value: string, query: string) => value.toLocaleLowerCase().includes(query.toLocaleLowerCase());

function findNovel(data: ProjectData, novelId: string): Novel {
  const novel = data.novels.find((item) => item.id === novelId);
  if (!novel) throw new Error(`Novel not found: ${novelId}`);
  return novel;
}

function findSketch(novel: Novel, sketchId: string): NovelSketch {
  const sketch = novel.sketches.find((item) => item.id === sketchId);
  if (!sketch) throw new Error(`Sketch not found: ${sketchId}`);
  return sketch;
}

function asTextResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

/**
 * Creates the Novel Studio MCP tool server.
 * Authentication and Google Drive access are intentionally injected through
 * StoryVerseRepository; this module never accepts client-supplied file IDs,
 * access tokens, or arbitrary Drive paths.
 */
export function createNovelStudioServer(repository: StoryVerseRepository) {
  const server = new McpServer({ name: "novel-studio", version: "0.1.0" });

  server.registerTool("list_novels", {
    title: "List novels",
    description: "List novels in the authenticated user's StoryVerse project.",
    inputSchema: {}
  }, async () => {
    const data = await repository.readProject();
    return asTextResult(data.novels.map(({ id, title, description, tags, chapters, sketches, createdAt }) => ({
      id, title, description, tags, chapterCount: chapters.length, referenceCount: sketches.length, createdAt
    })));
  });

  server.registerTool("get_chapter", {
    title: "Get chapter",
    description: "Retrieve a chapter's text and metadata from a novel.",
    inputSchema: { novelId: z.string().min(1), chapterId: z.string().min(1) }
  }, async ({ novelId, chapterId }) => {
    const data = await repository.readProject();
    const novel = findNovel(data, novelId);
    const chapter = novel.chapters.find((item: Chapter) => item.id === chapterId);
    if (!chapter) throw new Error(`Chapter not found: ${chapterId}`);
    return asTextResult({ novel: novel.title, ...chapter, plainText: text(chapter.content) });
  });

  server.registerTool("search_story", {
    title: "Search story",
    description: "Search novel titles, descriptions, chapters, sketches, and idea-box entries.",
    inputSchema: { query: z.string().min(1).max(300) }
  }, async ({ query }) => {
    const data = await repository.readProject();
    const results: Array<Record<string, unknown>> = [];
    for (const novel of data.novels) {
      if (includes(novel.title, query) || includes(novel.description, query)) {
        results.push({ type: "novel", novelId: novel.id, title: novel.title, description: novel.description });
      }
      for (const chapter of novel.chapters) {
        if (includes(chapter.title, query) || includes(text(chapter.content), query)) {
          results.push({ type: "chapter", novelId: novel.id, novelTitle: novel.title, chapterId: chapter.id, title: chapter.title, excerpt: text(chapter.content).slice(0, 700) });
        }
      }
      for (const sketch of novel.sketches) {
        if (includes(sketch.title, query) || includes(text(sketch.content), query) || sketch.tags.some((tag) => includes(tag, query))) {
          results.push({ type: "sketch", novelId: novel.id, novelTitle: novel.title, sketchId: sketch.id, title: sketch.title, tags: sketch.tags, excerpt: text(sketch.content).slice(0, 700) });
        }
      }
    }
    for (const idea of data.storyIdeas) {
      if (includes(idea.title, query) || includes(text(idea.synopsis), query) || idea.tags.some((tag) => includes(tag, query))) {
        results.push({ type: "idea", ideaId: idea.id, title: idea.title, tags: idea.tags, status: idea.status, excerpt: text(idea.synopsis).slice(0, 700) });
      }
    }
    return asTextResult(results.slice(0, 50));
  });

  server.registerTool("list_characters", {
    title: "List character profiles",
    description: "List character reference sketches. A sketch is considered a character when it has a Character tag (case-insensitive).",
    inputSchema: { novelId: z.string().min(1).optional() }
  }, async ({ novelId }) => {
    const data = await repository.readProject();
    const novels = novelId ? [findNovel(data, novelId)] : data.novels;
    return asTextResult(novels.flatMap((novel) => novel.sketches
      .filter((sketch) => sketch.tags.some((tag) => tag.toLocaleLowerCase() === "character"))
      .map((sketch) => ({ novelId: novel.id, novelTitle: novel.title, id: sketch.id, title: sketch.title, tags: sketch.tags, updatedAt: sketch.updatedAt }))));
  });

  server.registerTool("get_character", {
    title: "Get character profile",
    description: "Retrieve a character sketch by novel and sketch ID.",
    inputSchema: { novelId: z.string().min(1), sketchId: z.string().min(1) }
  }, async ({ novelId, sketchId }) => {
    const data = await repository.readProject();
    const novel = findNovel(data, novelId);
    const sketch = findSketch(novel, sketchId);
    if (!sketch.tags.some((tag) => tag.toLocaleLowerCase() === "character")) {
      throw new Error("The requested sketch is not tagged as a Character.");
    }
    return asTextResult({ novel: novel.title, ...sketch, plainText: text(sketch.content) });
  });

  server.registerTool("create_note", {
    title: "Create writing note",
    description: "Create an Idea Box entry in the authenticated user's StoryVerse project.",
    inputSchema: {
      title: z.string().min(1).max(200),
      synopsis: z.string().max(30000),
      tags: z.array(z.string().max(50)).max(20).optional()
    }
  }, async ({ title, synopsis, tags }) => {
    const data = await repository.readProject();
    const now = new Date().toISOString();
    const note: StoryIdea = {
      id: randomUUID(), title, synopsis, wordCount: text(synopsis).split(/\s+/).filter(Boolean).length,
      tags: tags ?? ["Note"], status: "Seedling", visitCount: 0, createdAt: now, updatedAt: now
    };
    const next = { ...data, storyIdeas: [...data.storyIdeas, note] };
    await repository.writeProject(next);
    return asTextResult({ created: true, note });
  });

  server.registerTool("update_note", {
    title: "Update writing note",
    description: "Update an existing Idea Box entry. Only the supplied fields are changed.",
    inputSchema: {
      noteId: z.string().min(1),
      title: z.string().min(1).max(200).optional(),
      synopsis: z.string().max(30000).optional(),
      tags: z.array(z.string().max(50)).max(20).optional()
    }
  }, async ({ noteId, title, synopsis, tags }) => {
    if (title === undefined && synopsis === undefined && tags === undefined) {
      throw new Error("Provide at least one field to update.");
    }
    const data = await repository.readProject();
    const index = data.storyIdeas.findIndex((idea) => idea.id === noteId);
    if (index < 0) throw new Error(`Note not found: ${noteId}`);
    const previous = data.storyIdeas[index];
    const updated: StoryIdea = {
      ...previous,
      ...(title !== undefined ? { title } : {}),
      ...(synopsis !== undefined ? { synopsis, wordCount: text(synopsis).split(/\s+/).filter(Boolean).length } : {}),
      ...(tags !== undefined ? { tags } : {}),
      updatedAt: new Date().toISOString()
    };
    const storyIdeas = [...data.storyIdeas];
    storyIdeas[index] = updated;
    await repository.writeProject({ ...data, storyIdeas });
    return asTextResult({ updated: true, note: updated });
  });

  return server;
}
