

import * as React from 'react';
import { HashRouter, Routes, Route, Navigate, useParams, useNavigate, useMatch, useLocation } from 'react-router-dom';
import { useProject } from './hooks/useProjectFile';
import { ProjectContext } from './contexts/ProjectContext';
import { TabProvider, TabContext } from './contexts/TabContext';
import { TabBar } from './components/TabBar';
import WelcomeScreen from './components/WelcomeScreen';
import Sidebar from './components/Sidebar';
import MobileNavigation from './components/MobileNavigation';

import HomePage from './pages/HomePage';
import CreateNovelPage from './pages/CreateNovelPage';
import ChapterEditorPage from './pages/ChapterEditorPage';
import NovelDetailPage from './pages/NovelDetailPage';
import ReadNovelPage from './pages/ReadNovelPage';
import DemosPage from './pages/DemosPage';
import StoryIdeaEditorPage from './pages/StoryIdeaEditorPage';
import SketchesPage from './pages/SketchesPage';
import SketchEditorPage from './pages/SketchEditorPage';
import WorkingModelPage from './pages/WorkingModelPage';
import { THEME_CONFIG } from './constants';
import { LoadingIcon, Bars3Icon, DocumentPlusIcon, UploadIcon, CloudIcon, ExclamationTriangleIcon, FolderIcon } from './components/Icons';
import { Theme, Language } from './types';
import { LanguageContext } from './contexts/LanguageContext';
import { translations } from './utils/translations';
import { useTranslations } from './hooks/useTranslations';
import { startPeriodicCacheCleanup } from './utils/cacheManager';

const NovelEditRedirect = () => {
    const { novelId } = useParams<{ novelId: string }>();
    const { projectData } = React.useContext(ProjectContext);

    if (!projectData || !novelId) {
        return <Navigate to="/" replace />; 
    }

    const novel = projectData.novels.find(n => n.id === novelId);
    
    if (!novel) {
        // Novel was not found, safely redirect to home.
        return <Navigate to="/" replace />;
    }

    if (novel.chapters.length === 0) {
        // If novel has no chapters, redirect to novel detail page.
        return <Navigate to={`/novel/${novelId}`} replace />;
    }

    const firstChapterId = novel.chapters[0].id;
    return <Navigate to={`/novel/${novelId}/edit/${firstChapterId}`} replace />;
};

const MainWorkspaceLayout = ({
    isSidebarPermanentlyHidden,
    isDesktopSidebarOpen,
    isMobileSidebarOpen,
    setIsDesktopSidebarOpen,
    setIsMobileSidebarOpen,
    themeClasses
}: {
    isSidebarPermanentlyHidden: boolean;
    isDesktopSidebarOpen: boolean;
    isMobileSidebarOpen: boolean;
    setIsDesktopSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setIsMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
    themeClasses: any;
}) => {
    const { isPopoutWindow } = React.useContext(TabContext);

    const toggleSidebar = React.useCallback(() => {
        setIsDesktopSidebarOpen(prev => !prev);
        setIsMobileSidebarOpen(prev => !prev);
    }, [setIsDesktopSidebarOpen, setIsMobileSidebarOpen]);

    const closeSidebar = React.useCallback(() => {
        setIsDesktopSidebarOpen(false);
        setIsMobileSidebarOpen(false);
    }, [setIsDesktopSidebarOpen, setIsMobileSidebarOpen]);

    if (isPopoutWindow) {
        return (
            <div className={`flex flex-col h-screen overflow-hidden ${themeClasses.bg} ${themeClasses.text}`}>
                <TabBar />
                <main className="flex-1 min-h-0 overflow-y-auto relative">
                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/create-novel" element={<CreateNovelPage />} />
                        <Route path="/demos" element={<DemosPage />} />
                        <Route path="/idea/:ideaId/edit" element={<StoryIdeaEditorPage />} />
                        <Route path="/sketches" element={<SketchesPage />} />
                        <Route path="/novel/:novelId/sketch/:sketchId/edit" element={<SketchEditorPage />} />
                        <Route path="/novel/:novelId" element={<NovelDetailPage />} />
                        <Route path="/novel/:novelId/read/:chapterId?" element={<ReadNovelPage />} />
                        <Route path="/novel/:novelId/edit" element={<NovelEditRedirect />} />
                        <Route path="/novel/:novelId/edit/:chapterId" element={<ChapterEditorPage />} />
                        <Route path="/working-model" element={<WorkingModelPage />} />
                    </Routes>
                </main>
            </div>
        );
    }

    const isAnySidebarOpen = isDesktopSidebarOpen || isMobileSidebarOpen;

    return (
        <div className={`flex h-screen flex-col overflow-hidden ${themeClasses.bg} ${themeClasses.text}`}>
            {/* Desktop workspace chrome remains unchanged; phones use their own navigation shell. */}
            <div className="hidden md:block">
                <TabBar onToggleSidebar={toggleSidebar} />
            </div>
            <MobileNavigation />

            <div className="relative flex min-h-0 flex-1 overflow-hidden">
                {/* Backdrop Overlay when Sidebar is Open (Auto-closes when clicking anywhere outside) */}
                {!isSidebarPermanentlyHidden && isAnySidebarOpen && (
                    <div className="hidden md:block">
                        <div
                            className="fixed inset-0 bg-black/50 z-30 transition-opacity animate-fade-in"
                            onClick={closeSidebar}
                            aria-hidden="true"
                        />
                    </div>
                )}
                
                {/* Auto-Hiding Drawer Sidebar */}
                {!isSidebarPermanentlyHidden && (
                    <div className="hidden md:block">
                    <div 
                        className={`fixed inset-y-0 left-0 z-40 transition-transform duration-300 ease-in-out shadow-2xl ${
                            isAnySidebarOpen ? 'translate-x-0' : '-translate-x-full'
                        }`}
                    >
                        <Sidebar onLinkClick={closeSidebar} />
                    </div>
                    </div>
                )}
                
                <main 
                    className="relative min-h-0 flex-1 overflow-y-auto pb-3 md:pb-0"
                    onClick={() => {
                        if (isAnySidebarOpen) {
                            closeSidebar();
                        }
                    }}
                >
                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/create-novel" element={<CreateNovelPage />} />
                        <Route path="/demos" element={<DemosPage />} />
                        <Route path="/idea/:ideaId/edit" element={<StoryIdeaEditorPage />} />
                        <Route path="/sketches" element={<SketchesPage />} />
                        <Route path="/novel/:novelId/sketch/:sketchId/edit" element={<SketchEditorPage />} />
                        <Route path="/novel/:novelId" element={<NovelDetailPage />} />
                        <Route path="/novel/:novelId/read/:chapterId?" element={<ReadNovelPage />} />
                        <Route path="/novel/:novelId/edit" element={<NovelEditRedirect />} />
                        <Route path="/novel/:novelId/edit/:chapterId" element={<ChapterEditorPage />} />
                        <Route path="/working-model" element={<WorkingModelPage />} />
                    </Routes>
                </main>
            </div>
        </div>
    );
};

const AppContent = () => {
    const project = useProject();
    const t = useTranslations();
    
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = React.useState(false);
    const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = React.useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const initialLoadHandled = React.useRef(false);

    // This effect handles redirecting to the home page on initial load or after import.
    React.useEffect(() => {
        if (project.status === 'ready' && !initialLoadHandled.current) {
            initialLoadHandled.current = true;
        }
    }, [project.status]);

    // Start periodic cache cleanup (deletes browser/temp caches after 30 minutes)
    React.useEffect(() => {
        const cleanup = startPeriodicCacheCleanup();
        return cleanup;
    }, []);

    const theme = React.useMemo(() => {
        const projectTheme = project.projectData?.settings?.theme || 'book';
        return (projectTheme in THEME_CONFIG) ? projectTheme as Theme : 'book';
    }, [project.projectData]);

    const language = React.useMemo(() => {
        const projectLang = project.projectData?.settings?.language || 'en';
        return (projectLang in translations) ? projectLang as Language : 'en';
    }, [project.projectData]);

    const currentTranslations = React.useMemo(() => {
        return translations[language];
    }, [language]);

    const themeClasses = React.useMemo(() => {
        return THEME_CONFIG[theme];
    }, [theme]);

    const contextValue = React.useMemo(() => ({
        projectData: project.projectData,
        setProjectData: project.setProjectData,
        updateDailyWordCount: project.updateDailyWordCount,
        status: project.status,
        projectName: project.projectName,
        storageMode: project.storageMode,
        diskSyncState: project.diskSyncState,
        isNativePickerAvailable: project.isNativePickerAvailable,
        localFileNotice: project.localFileNotice,
        dismissLocalFileNotice: project.dismissLocalFileNotice,
        userProfile: project.userProfile,
        saveStatus: project.saveStatus,
        signInWithGoogle: project.signInWithGoogle,
        signOut: project.signOut,
        createProjectOnDrive: project.createProjectOnDrive,
        createLocalProject: project.createLocalProject,
        openLocalProject: project.openLocalProject,
        openLocalProjectStandard: project.openLocalProjectStandard,
        resumeDiskSync: project.resumeDiskSync,
        linkLocalDiskFile: project.linkLocalDiskFile,
        downloadProject: project.downloadProject,
        closeProject: project.closeProject,
        uploadProjectToDrive: project.uploadProjectToDrive,
        overwriteDriveProject: project.overwriteDriveProject,
        loadDriveProjectAndDiscardLocal: project.loadDriveProjectAndDiscardLocal,
        connectLocalToDrive: project.connectLocalToDrive,
        theme,
        themeClasses,
    }), [
        project.projectData,
        project.setProjectData,
        project.updateDailyWordCount,
        project.status,
        project.projectName,
        project.storageMode,
        project.diskSyncState,
        project.isNativePickerAvailable,
        project.localFileNotice,
        project.dismissLocalFileNotice,
        project.userProfile,
        project.saveStatus,
        project.signInWithGoogle,
        project.signOut,
        project.createProjectOnDrive,
        project.createLocalProject,
        project.openLocalProject,
        project.openLocalProjectStandard,
        project.resumeDiskSync,
        project.linkLocalDiskFile,
        project.downloadProject,
        project.closeProject,
        project.uploadProjectToDrive,
        project.overwriteDriveProject,
        project.loadDriveProjectAndDiscardLocal,
        project.connectLocalToDrive,
        theme,
        themeClasses,
    ]);

    const onEditPage = useMatch('/novel/:novelId/edit/:chapterId');
    const onReadPage = useMatch('/novel/:novelId/read/:chapterId?');
    const onIdeaEditPage = useMatch('/idea/:ideaId/edit');
    const onSketchEditPage = useMatch('/novel/:novelId/sketch/:sketchId/edit');
    const onWorkingModelPage = useMatch('/working-model');
    const isSidebarPermanentlyHidden = !!onEditPage || !!onReadPage || !!onIdeaEditPage || !!onSketchEditPage || !!onWorkingModelPage;

    const renderContent = () => {
        switch (project.status) {
            case 'loading':
                return (
                    <div className={`flex items-center justify-center h-screen ${themeClasses.bg} ${themeClasses.text}`}>
                        <LoadingIcon className="w-12 h-12 animate-spin" />
                    </div>
                );
            case 'welcome':
                return (
                    <WelcomeScreen 
                        onGoogleSignIn={project.signInWithGoogle}
                        onCreateLocalProject={project.createLocalProject}
                        onOpenLocalProject={project.openLocalProject}
                    />
                );
            case 'drive-no-project':
                return (
                     <div className={`flex flex-col items-center justify-center h-screen ${themeClasses.bg} ${themeClasses.text}`}>
                        <div className={`w-full max-w-lg p-8 text-center rounded-lg ${themeClasses.bgSecondary}`}>
                            <h2 className={`text-2xl font-bold mb-2 ${themeClasses.accentText}`}>Welcome, {project.userProfile?.email}!</h2>
                            <p className={`${themeClasses.accentText} opacity-80 mb-6`}>
                            No StoryVerse project was found on your Google Drive. Get started by creating a new project or uploading an existing one.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <button
                                onClick={() => project.createProjectOnDrive()}
                                className={`flex items-center justify-center w-full sm:w-auto px-6 py-3 text-lg font-semibold rounded-lg ${themeClasses.accent} ${themeClasses.accentText} hover:opacity-90`}
                            >
                                <DocumentPlusIcon className="w-6 h-6 mr-3" />
                                Create New Project
                            </button>
                            <button
                                onClick={project.uploadProjectToDrive}
                                className={`flex items-center justify-center w-full sm:w-auto px-6 py-3 text-lg font-semibold rounded-lg ${themeClasses.bgTertiary} ${themeClasses.accentText} hover:opacity-80`}
                            >
                                <UploadIcon className="w-6 h-6 mr-3" />
                                Upload Local Project
                            </button>
                            </div>
                            <div className="mt-8 text-center">
                                <button onClick={() => project.signOut()} className={`text-sm ${themeClasses.textSecondary} hover:underline`}>
                                    Sign Out & Use Local File
                                </button>
                            </div>
                        </div>
                    </div>
                );
            case 'drive-conflict':
                 return (
                    <div className={`flex flex-col items-center justify-center h-screen ${themeClasses.bg} ${themeClasses.text}`}>
                        <div className={`w-full max-w-xl p-8 text-center rounded-lg ${themeClasses.bgSecondary}`}>
                            <h2 className={`text-2xl font-bold mb-2 ${themeClasses.accentText}`}>Project Conflict</h2>
                            <p className={`${themeClasses.accentText} opacity-80 mb-6`}>
                                You have a project saved locally and another on Google Drive. How would you like to proceed?
                            </p>
                            <div className="space-y-4">
                                <button
                                    onClick={project.overwriteDriveProject}
                                    className={`flex flex-col items-center justify-center w-full px-6 py-4 text-lg font-semibold rounded-lg ${themeClasses.accent} ${themeClasses.accentText} hover:opacity-90`}
                                >
                                    <div className="flex items-center">
                                        <UploadIcon className="w-6 h-6 mr-3" />
                                        <span>Upload Local Project</span>
                                    </div>
                                    <span className="text-sm font-normal opacity-80 mt-1">This will overwrite the project on Google Drive.</span>
                                </button>
                                <button
                                    onClick={project.loadDriveProjectAndDiscardLocal}
                                    className={`flex flex-col items-center justify-center w-full px-6 py-4 text-lg font-semibold rounded-lg ${themeClasses.bgTertiary} ${themeClasses.accentText} hover:opacity-80`}
                                >
                                    <div className="flex items-center">
                                        <CloudIcon className="w-6 h-6 mr-3" />
                                        <span>Use Cloud Project</span>
                                    </div>
                                    <span className="text-sm font-normal opacity-80 mt-1">Your local changes will not be uploaded.</span>
                                </button>
                            </div>
                             <div className="mt-8 text-center">
                                <button onClick={() => project.signOut()} className={`text-sm ${themeClasses.textSecondary} hover:underline`}>
                                    Sign Out & Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                );
            case 'ready':
                if (!project.projectData) return null;
                return (
                    <MainWorkspaceLayout
                        isSidebarPermanentlyHidden={isSidebarPermanentlyHidden}
                        isDesktopSidebarOpen={isDesktopSidebarOpen}
                        isMobileSidebarOpen={isMobileSidebarOpen}
                        setIsDesktopSidebarOpen={setIsDesktopSidebarOpen}
                        setIsMobileSidebarOpen={setIsMobileSidebarOpen}
                        themeClasses={themeClasses}
                    />
                );
            default:
                return null;
        }
    };

    const notice = project.localFileNotice;
    const noticeMessage = notice
        ? notice.type === 'invalid-json'
            ? currentTranslations.invalidProjectFileMessage(notice.fileName || 'file.json')
            : notice.type === 'read-error'
                ? currentTranslations.readErrorMessage(notice.fileName || 'file.json')
                : currentTranslations.directDiskBlockedMessage
        : '';

    return (
        <ProjectContext.Provider value={contextValue}>
            <LanguageContext.Provider value={currentTranslations}>
                <TabProvider navigate={navigate} currentPath={location.pathname}>
                    <div className="font-sans">
                        {renderContent()}
                        {notice && (
                            <div
                                className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
                                role="dialog"
                                aria-modal="true"
                                onClick={project.dismissLocalFileNotice}
                            >
                                <div
                                    className={`w-full max-w-md rounded-xl border p-6 shadow-2xl ${themeClasses.bgSecondary} ${theme === 'book' ? themeClasses.accentText : themeClasses.text} ${themeClasses.border}`}
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className="flex items-start space-x-3">
                                        <ExclamationTriangleIcon className="w-6 h-6 text-amber-500 flex-shrink-0 mt-0.5" />
                                        <div className="min-w-0 flex-1">
                                            <h3 className="text-lg font-bold">
                                                {currentTranslations.fileOpenFailedTitle}
                                            </h3>
                                            <p className="mt-2 text-sm opacity-90">
                                                {noticeMessage}
                                            </p>
                                            {notice.detail && (
                                                <p className="mt-2 text-xs opacity-60 break-words">
                                                    {notice.detail}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                                        <button
                                            onClick={project.dismissLocalFileNotice}
                                            className={`px-4 py-2 text-sm font-semibold rounded-lg border ${themeClasses.border} hover:opacity-80 transition-opacity`}
                                        >
                                            {currentTranslations.close}
                                        </button>
                                        {notice.showStandardPickerOption && (
                                            <button
                                                onClick={() => project.openLocalProjectStandard()}
                                                className={`flex items-center space-x-2 px-4 py-2 text-sm font-semibold rounded-lg ${themeClasses.accent} ${themeClasses.accentText} hover:opacity-90 transition-opacity`}
                                            >
                                                <FolderIcon className="w-4 h-4" />
                                                <span>{currentTranslations.openWithStandardPicker}</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </TabProvider>
            </LanguageContext.Provider>
        </ProjectContext.Provider>
    );
};



function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}

export default App;