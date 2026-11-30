# Novel Studio MCP integration

This package contains the data-aware MCP tool layer for StoryVerse. It is deliberately isolated from the React application so the existing offline-first storage and Google Drive UI are not changed.

## Current storage decision (Option B)

- Google Drive remains the canonical cloud project store.
- StoryVerse's existing local JSON / IndexedDB / disk-sync behavior remains unchanged.
- This MCP package reads and writes the same serialized `ProjectData` document through an authenticated repository adapter.
- Firebase is reserved for integration identity / account-link metadata if and when a Firebase project is configured. It is not a second novel database.

## Tools implemented

- `list_novels`
- `get_chapter`
- `search_story`
- `list_characters`
- `get_character`
- `create_note`
- `update_note`

Character profiles are the existing `NovelSketch` entries tagged `Character`. Writing notes are represented by existing `StoryIdea` entries in the Idea Box. Chapter and sketch content remains HTML, matching StoryVerse's data schema.

## Security boundary

The MCP tools accept no Google access tokens, Drive file IDs, or arbitrary file paths from tool arguments. A future authenticated transport must construct a per-user `StoryVerseRepository` after validating the user's OAuth identity and bind it to that user's own Drive appData file. The repository implementation must use least-privilege Google OAuth scopes and must never expose refresh tokens to the model or browser.

## Not yet included

This is the first integration layer, not a deployable MCP endpoint. It intentionally does not add an unauthenticated API route or pretend that Firebase / Google OAuth credentials exist. Before enabling ChatGPT connectivity, add and test:
1. Google OAuth authorization-code flow with offline access and secure refresh-token storage.
2. A per-user Google Drive repository adapter for the existing `StoryVerse-Project.json` appData file.
3. MCP Streamable HTTP transport and the host-required OAuth discovery / protected-resource metadata.
4. Conflict detection using Drive file metadata / revision state before writes.
5. Automated tests and deployment environment variables.

## Development

From this directory:

```bash
npm install
npm run typecheck
```

The package uses the official MCP TypeScript SDK and Zod. It does not alter the main StoryVerse dependencies.
