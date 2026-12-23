import * as React from 'react';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { ProjectData, UserProfile } from '../types';

// --- Constants ---
const PROJECT_FILE_HANDLE_KEY = 'storyverse-project-file-handle';
export const DRIVE_PROJECT_FILENAME = 'StoryVerse-Project.json';
const GAPI_AUTH_TOKEN_KEY = 'storyverse-gapi-auth-token';
const DRIVE_FILE_ID_KEY = 'storyverse-drive-file-id';
const USER_PROFILE_KEY = 'storyverse-user-profile';
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '';
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY?.trim() ?? '';
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';

// --- Type definitions ---
declare const google: any;
declare const gapi: any;
type TokenResponse = any;
// Add a type for the stored token to include expiration data.
interface StoredToken extends TokenResponse {
    expires_at: number;
}

export class PermanentAuthError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'PermanentAuthError';
    }
}

export class ExpiredVersionError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ExpiredVersionError';
    }
}


// --- Helper Functions ---
export function isNativeFileSystemPickerUsable(): boolean {
    if (typeof window === 'undefined') return false;
    if (!('showOpenFilePicker' in window) || !('showSaveFilePicker' in window)) {
        return false;
    }
    try {
        if (window.location?.ancestorOrigins && window.location.ancestorOrigins.length > 0) {
            return false;
        }
        // Cross-origin iframes (like embedded previews) throw SecurityError on showOpenFilePicker/showSaveFilePicker.
        return window.self === window.top;
    } catch {
        return false;
    }
}

export async function queryPermissionSafe(
    handle: FileSystemHandle,
    mode: 'read' | 'readwrite' = 'readwrite'
): Promise<PermissionState> {
    try {
        return await handle.queryPermission({ mode });
    } catch {
        return 'denied';
    }
}

export async function requestPermissionSafe(
    handle: FileSystemHandle,
    mode: 'read' | 'readwrite' = 'readwrite'
): Promise<PermissionState> {
    try {
        return await handle.requestPermission({ mode });
    } catch {
        return 'prompt';
    }
}

export type HandleReadResult =
    | { status: 'ok'; name: string; data: any; lastModified: number; writePermission: PermissionState }
    | { status: 'needs-permission'; name: string }
    | { status: 'not-found'; name: string }
    | { status: 'error'; name: string; error: unknown };

export type HandleWriteResult =
    | { ok: true; syncedAt: string }
    | { ok: false; reason: 'no-handle' | 'needs-permission' | 'error'; error?: unknown };

export function useProjectStorage() {
    const driveFileIdRef = React.useRef<string | null>(null);
    const driveFileModifiedTimeRef = React.useRef<string | null>(null);
    const projectFileHandleRef = React.useRef<FileSystemFileHandle | null>(null);

    const tokenClientRef = React.useRef<any>(null);
    const gisCallbackRef = React.useRef<((response: any) => void) | null>(null);
    const gisErrorCallbackRef = React.useRef<((error: any) => void) | null>(null);

    const initTokenClientOnce = React.useCallback(() => {
        if (!CLIENT_ID) {
            throw new Error('Google Drive sign-in is not configured. Set VITE_GOOGLE_CLIENT_ID to your Google Web OAuth client ID.');
        }
        if (!tokenClientRef.current && typeof google !== 'undefined' && google.accounts?.oauth2) {
            tokenClientRef.current = google.accounts.oauth2.initTokenClient({
                client_id: CLIENT_ID,
                scope: SCOPES,
                callback: (tokenResponse: any) => {
                    if (gisCallbackRef.current) {
                        gisCallbackRef.current(tokenResponse);
                    }
                },
                error_callback: (error: any) => {
                    if (gisErrorCallbackRef.current) {
                        gisErrorCallbackRef.current(error);
                    }
                }
            });
        }
        return tokenClientRef.current;
    }, []);

    const signOut = React.useCallback(async () => {
        if (typeof gapi !== 'undefined' && gapi.client) {
            gapi.client.setToken('');
        }
        await idbDel(GAPI_AUTH_TOKEN_KEY);
        // Keep the project ID so reconnecting can resume the same cloud project.
        // If a different Google account is used, Drive will reject the stale ID and
        // loadFromDrive will clear it before searching that account's files.
        await idbDel(USER_PROFILE_KEY);
        driveFileIdRef.current = null;
        driveFileModifiedTimeRef.current = null;
        if (typeof google !== 'undefined' && google?.accounts?.id) {
          google.accounts.id.disableAutoSelect();
        }
        console.log('User signed out. Local session data cleared.');
    }, []);

    const getStoredProfile = React.useCallback(async (): Promise<UserProfile | null> => {
        return await idbGet<UserProfile>(USER_PROFILE_KEY) || null;
    }, []);

    const refreshTokenAndGetProfile = React.useCallback(async (): Promise<UserProfile | null> => {
        console.log("Attempting to refresh token silently...");
        return new Promise((resolve) => {
            try {
                const tokenClient = initTokenClientOnce();
                if (!tokenClient) {
                    console.error("Token client not initialized (Google GIS library not loaded).");
                    resolve(null);
                    return;
                }

                gisCallbackRef.current = async (tokenResponse: TokenResponse) => {
                    if (tokenResponse && tokenResponse.access_token) {
                        console.log("Silent token refresh successful.");
                        const expires_at = Date.now() + (tokenResponse.expires_in * 1000);
                        const storedToken: StoredToken = { ...tokenResponse, expires_at };
                        await idbSet(GAPI_AUTH_TOKEN_KEY, storedToken);

                        gapi.client.setToken(tokenResponse);
                        
                        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                            headers: { 'Authorization': `Bearer ${tokenResponse.access_token}` }
                        });

                        if (!userInfoRes.ok) {
                            console.error("Could not fetch user info after token refresh.");
                            resolve(null);
                            return;
                        }
                        const userInfo = await userInfoRes.json();
                        const profile: UserProfile = { name: userInfo.name, email: userInfo.email, picture: userInfo.picture };
                        await idbSet(USER_PROFILE_KEY, profile);
                        resolve(profile);
                    } else {
                        console.log("Silent token refresh failed to get access_token.");
                        resolve(null);
                    }
                };

                gisErrorCallbackRef.current = (error: any) => {
                    console.warn("Silent token refresh error:", error);
                    resolve(null);
                };

                tokenClient.requestAccessToken({ prompt: 'none' });
            } catch (error) {
                console.error("Error setting up silent token refresh.", error);
                resolve(null);
            }
        });
    }, [initTokenClientOnce]);

    const getAccessToken = React.useCallback(async (): Promise<string> => {
        let token = await idbGet<StoredToken>(GAPI_AUTH_TOKEN_KEY);
        const FIVE_MINUTES_IN_MS = 5 * 60 * 1000;
    
        if (!token || !token.access_token || Date.now() >= (token.expires_at - FIVE_MINUTES_IN_MS)) {
            console.log("Token is missing, expired, or expiring soon. Refreshing proactively.");
            const newProfile = await refreshTokenAndGetProfile();
            if (!newProfile) {
                throw new PermanentAuthError("Could not refresh your Google session. Please sign in again to continue saving.");
            }
            token = await idbGet<StoredToken>(GAPI_AUTH_TOKEN_KEY);
        }
    
        if (!token || !token.access_token) {
            throw new PermanentAuthError("No valid auth token available.");
        }
    
        return token.access_token;
    }, [refreshTokenAndGetProfile]);

    const createOnDrive = React.useCallback(async (data: ProjectData): Promise<{ fileId: string, name: string }> => {
        console.log("Creating new file on Google Drive via fetch...");
        const accessToken = await getAccessToken();

        const createResponse = await fetch('https://www.googleapis.com/drive/v3/files', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: DRIVE_PROJECT_FILENAME,
                mimeType: 'application/json',
            })
        });

        if (!createResponse.ok) {
            const errorBody = await createResponse.json().catch(() => ({}));
            throw new Error(`File metadata creation failed: ${errorBody?.error?.message || createResponse.statusText}`);
        }

        const createResult = await createResponse.json();
        const fileId = createResult.id;
        if (!fileId) {
            throw new Error("File creation failed: No ID returned from Drive API.");
        }
        console.log(`File metadata created with ID: ${fileId}`);
        
        const uploadResponse = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        if (!uploadResponse.ok) {
            const errorBody = await uploadResponse.json().catch(() => ({}));
            throw new Error(`File content upload failed: ${errorBody?.error?.message || uploadResponse.statusText}`);
        }
        
        const metadataResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=modifiedTime`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        if (metadataResponse.ok) {
            const metadata = await metadataResponse.json();
            driveFileModifiedTimeRef.current = metadata.modifiedTime;
        }

        console.log("File content uploaded successfully.");
        driveFileIdRef.current = fileId;
        await idbSet(DRIVE_FILE_ID_KEY, fileId);
        return { fileId: fileId, name: createResult.name };
    }, [getAccessToken]);
    
    const saveToDrive = React.useCallback(async (data: ProjectData) => {
        let fileId = driveFileIdRef.current || await idbGet<string>(DRIVE_FILE_ID_KEY);
    
        if (!fileId) {
            console.log("No Drive file ID found, creating a new file...");
            const { fileId: newFileId } = await createOnDrive(data);
            console.log(`New file created on Drive with ID: ${newFileId}.`);
            return;
        }
        
        driveFileIdRef.current = fileId;
    
        try {
            const accessToken = await getAccessToken();

            if (driveFileModifiedTimeRef.current) {
                const checkResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=modifiedTime`, {
                    headers: { 'Authorization': `Bearer ${accessToken}` }
                });
                if (checkResponse.ok) {
                    const checkData = await checkResponse.json();
                    if (checkData.modifiedTime) {
                        const driveTime = new Date(checkData.modifiedTime).getTime();
                        const localTime = new Date(driveFileModifiedTimeRef.current).getTime();
                        if (driveTime > localTime + 2000) {
                            throw new ExpiredVersionError("Project was modified on another device.");
                        }
                    }
                }
            }

            console.log(`Initiating upload for Drive file: ${fileId} via fetch`);
            const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
    
            if (response.ok) {
                console.log("File updated successfully using fetch.");
                const updateResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=modifiedTime`, {
                    headers: { 'Authorization': `Bearer ${accessToken}` }
                });
                if (updateResponse.ok) {
                    const updateData = await updateResponse.json();
                    driveFileModifiedTimeRef.current = updateData.modifiedTime;
                }
                return;
            }
    
            const errorBody = await response.json().catch(() => ({}));
    
            if (response.status === 404) {
                 console.log("File not found on Drive. Creating a new one.");
                 await idbDel(DRIVE_FILE_ID_KEY);
                 driveFileIdRef.current = null;
                 await createOnDrive(data);
                 return;
            }
    
            if (response.status === 401 || response.status === 403) {
                throw new PermanentAuthError(errorBody?.error?.message || "Google Drive authentication failed.");
            }
    
            throw new Error(errorBody?.error?.message || `HTTP error! status: ${response.status}`);
        } catch (error) {
            console.error("Failed to update Drive file with fetch:", error);
            throw error;
        }
    }, [getAccessToken, createOnDrive]);

    const loadFromDrive = React.useCallback(async (): Promise<{ name: string, data: ProjectData } | null> => {
        const storedFileId = await idbGet<string>(DRIVE_FILE_ID_KEY);
        if (storedFileId) {
            console.log(`Attempting to load project file from stored ID: ${storedFileId}`);
            try {
                const fileMetadata = await gapi.client.request({
                    path: `https://www.googleapis.com/drive/v3/files/${storedFileId}`,
                    params: { fields: 'id, name, trashed, modifiedTime, parents' }
                });

                if (fileMetadata.result && !fileMetadata.result.trashed) {
                    const contentResponse = await gapi.client.request({
                        path: `https://www.googleapis.com/drive/v3/files/${storedFileId}`,
                        params: { alt: 'media' }
                    });
                    const isPrivateAppDataFile = (fileMetadata.result.parents || []).includes('appDataFolder');
                    if (isPrivateAppDataFile) {
                        // Move legacy private appDataFolder projects into visible My Drive
                        // so users can inspect Drive version history and use the same file
                        // across devices. Keep the old private file as a safety copy.
                        const migrated = await createOnDrive(contentResponse.result);
                        console.log(`Migrated legacy app-data project to visible Drive file: ${migrated.fileId}`);
                        return { name: migrated.name, data: contentResponse.result };
                    }
                    driveFileIdRef.current = storedFileId;
                    driveFileModifiedTimeRef.current = fileMetadata.result.modifiedTime;
                    console.log(`Successfully loaded file from stored ID.`);
                    return { name: fileMetadata.result.name, data: contentResponse.result };
                } else {
                    console.log("Stored file ID was trashed or invalid. Clearing it.");
                    await idbDel(DRIVE_FILE_ID_KEY);
                }
            } catch (error: any) {
                 if (error.status !== 404) {
                    // Permission/auth errors must not be mistaken for a missing file.
                    console.error("An error occurred loading the stored Drive project.", error);
                    throw error;
                 }
                 console.warn("Stored Drive file ID was not found. Clearing it and searching by name.", error);
                 await idbDel(DRIVE_FILE_ID_KEY);
                 driveFileIdRef.current = null;
                 driveFileModifiedTimeRef.current = null;
            }
        }

        console.log("Searching for the project in legacy app data and visible Google Drive...");
        // Older StoryVerse releases stored this file in appDataFolder. Search it first
        // and migrate it, preserving the original as a backup.
        const legacyResponse = await gapi.client.request({
            path: 'https://www.googleapis.com/drive/v3/files',
            params: {
                q: `name='${DRIVE_PROJECT_FILENAME}' and trashed=false`,
                fields: 'files(id, name, modifiedTime)',
                orderBy: 'modifiedTime desc',
                pageSize: 1,
                spaces: 'appDataFolder'
            }
        });
        if (legacyResponse.result.files && legacyResponse.result.files.length > 0) {
            const legacyFile = legacyResponse.result.files[0];
            const legacyContent = await gapi.client.request({
                path: `https://www.googleapis.com/drive/v3/files/${legacyFile.id}`,
                params: { alt: 'media' }
            });
            const migrated = await createOnDrive(legacyContent.result);
            console.log(`Migrated legacy app-data project to visible Drive file: ${migrated.fileId}`);
            return { name: migrated.name, data: legacyContent.result };
        }

        const listResponse = await gapi.client.request({
            path: 'https://www.googleapis.com/drive/v3/files',
            params: {
                q: `name='${DRIVE_PROJECT_FILENAME}' and trashed=false`,
                fields: 'files(id, name, modifiedTime)',
                orderBy: 'modifiedTime desc',
                pageSize: 1,
                spaces: 'drive'
            }
        });

        if (listResponse.result.files && listResponse.result.files.length > 0) {
            const file = listResponse.result.files[0];
            console.log(`Found most recent project file by name with ID: ${file.id}`);
            driveFileIdRef.current = file.id;
            driveFileModifiedTimeRef.current = file.modifiedTime;
            await idbSet(DRIVE_FILE_ID_KEY, file.id);
            
            const contentResponse = await gapi.client.request({
                path: `https://www.googleapis.com/drive/v3/files/${file.id}`,
                params: { alt: 'media' }
            });

            return { name: file.name, data: contentResponse.result };
        }
        
        console.log("No project file found on Google Drive.");
        return null;
    }, []);

    const signIn = React.useCallback(async (): Promise<UserProfile> => {
      return new Promise((resolve, reject) => {
        try {
            const tokenClient = initTokenClientOnce();
            if (!tokenClient) {
                reject(new Error("Sign in failed: Google GIS library not loaded."));
                return;
            }

            gisCallbackRef.current = async (tokenResponse: TokenResponse) => {
                if (tokenResponse && tokenResponse.access_token) {
                    const expires_at = Date.now() + (tokenResponse.expires_in * 1000);
                    const storedToken: StoredToken = { ...tokenResponse, expires_at };
                    await idbSet(GAPI_AUTH_TOKEN_KEY, storedToken);

                    gapi.client.setToken(tokenResponse);
                    const userInfo = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                        headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                    }).then(res => res.json());
                    const profile = { name: userInfo.name, email: userInfo.email, picture: userInfo.picture };
                    await idbSet(USER_PROFILE_KEY, profile);
                    resolve(profile);
                } else {
                    reject(new Error("Sign in failed: No access token received."));
                }
            };

            gisErrorCallbackRef.current = (error: any) => {
                console.error("Google Sign-In Error:", error);
                reject(new Error(`Sign in failed: ${error.type || 'Unknown error'}`));
            };

            tokenClient.requestAccessToken();
        } catch (error) {
            reject(error);
        }
      });
    }, [initTokenClientOnce]);

    const initGapiClient = React.useCallback(async (): Promise<void> => {
        await new Promise<void>((resolve, reject) => {
            if ((window as any).gapiLoaded) return resolve();
            const timeout = setTimeout(() => reject(new Error("Google API script failed to load.")), 10000);
            window.addEventListener('gapi-loaded', () => { clearTimeout(timeout); resolve(); }, { once: true });
        });

        console.log("Initializing GAPI client...");
        await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error("gapi.load timed out")), 5000);
            gapi.load('client', () => { clearTimeout(timeout); resolve(); });
        });
        if (!API_KEY) {
            throw new Error('Google Drive API is not configured. Set VITE_GOOGLE_API_KEY to an API key from the same Google Cloud project as VITE_GOOGLE_CLIENT_ID.');
        }
        await gapi.client.init({ apiKey: API_KEY }).catch((err: any) => {
            console.error("GAPI client init failed:", err);
            throw new Error(`Initialization failed:\n${err.details || 'Unknown error.'}`);
        });

        const storedToken = await idbGet<StoredToken>(GAPI_AUTH_TOKEN_KEY);
        if (storedToken && storedToken.access_token) {
            console.log("Restoring previous session token to GAPI client.");
            gapi.client.setToken(storedToken);
        }
    }, []);

    // --- Local File System Functions ---
    const getHandleFromIdb = React.useCallback(async () => {
        try {
            return await idbGet<FileSystemFileHandle>(PROJECT_FILE_HANDLE_KEY);
        } catch {
            return undefined;
        }
    }, []);

    const saveHandleToIdb = React.useCallback(async (handle: FileSystemFileHandle) => {
        projectFileHandleRef.current = handle;
        try {
            await idbSet(PROJECT_FILE_HANDLE_KEY, handle);
        } catch (err) {
            console.warn("Could not persist file handle to IndexedDB:", err);
        }
    }, []);

    const clearHandleFromIdb = React.useCallback(async () => {
        projectFileHandleRef.current = null;
        try {
            await idbDel(PROJECT_FILE_HANDLE_KEY);
        } catch (err) {
            console.warn("Could not clear file handle from IndexedDB:", err);
        }
    }, []);

    const getCachedFileHandle = React.useCallback(async (): Promise<FileSystemFileHandle | null> => {
        if (projectFileHandleRef.current) return projectFileHandleRef.current;
        const stored = await getHandleFromIdb();
        if (stored) {
            projectFileHandleRef.current = stored;
            return stored;
        }
        return null;
    }, [getHandleFromIdb]);

    const readFileFromHandle = React.useCallback(async (
        handle: FileSystemFileHandle,
        requestGesturePermission = false
    ): Promise<HandleReadResult> => {
        projectFileHandleRef.current = handle;
        try {
            let readState = await queryPermissionSafe(handle, 'read');
            let writeState = await queryPermissionSafe(handle, 'readwrite');

            if (readState !== 'granted') {
                if (!requestGesturePermission) {
                    return { status: 'needs-permission', name: handle.name };
                }
                writeState = await requestPermissionSafe(handle, 'readwrite');
                readState = writeState === 'granted' ? 'granted' : await queryPermissionSafe(handle, 'read');
                if (readState !== 'granted') {
                    return { status: 'needs-permission', name: handle.name };
                }
            }

            const file = await handle.getFile();
            const content = await file.text();
            const parsed = JSON.parse(content);
            return {
                status: 'ok',
                name: handle.name,
                data: parsed,
                lastModified: file.lastModified,
                writePermission: writeState,
            };
        } catch (error: any) {
            if (error?.name === 'NotFoundError') {
                return { status: 'not-found', name: handle.name };
            }
            if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
                return { status: 'needs-permission', name: handle.name };
            }
            return { status: 'error', name: handle.name, error };
        }
    }, []);

    const writeFileToHandle = React.useCallback(async (
        data: ProjectData,
        requestGesturePermission = false
    ): Promise<HandleWriteResult> => {
        const handle = await getCachedFileHandle();
        if (!handle) {
            return { ok: false, reason: 'no-handle' };
        }

        try {
            let writeState = await queryPermissionSafe(handle, 'readwrite');
            if (writeState !== 'granted') {
                if (!requestGesturePermission) {
                    return { ok: false, reason: 'needs-permission' };
                }
                writeState = await requestPermissionSafe(handle, 'readwrite');
                if (writeState !== 'granted') {
                    return { ok: false, reason: 'needs-permission' };
                }
            }

            const writable = await handle.createWritable();
            await writable.write(JSON.stringify(data));
            await writable.close();
            return { ok: true, syncedAt: new Date().toISOString() };
        } catch (error: any) {
            if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
                return { ok: false, reason: 'needs-permission', error };
            }
            return { ok: false, reason: 'error', error };
        }
    }, [getCachedFileHandle]);

    return {
        initGapiClient,
        refreshTokenAndGetProfile,
        getStoredProfile,
        signIn,
        signOut,
        loadFromDrive,
        saveToDrive,
        createOnDrive,
        getHandleFromIdb,
        getCachedFileHandle,
        saveHandleToIdb,
        clearHandleFromIdb,
        readFileFromHandle,
        writeFileToHandle,
    };
}