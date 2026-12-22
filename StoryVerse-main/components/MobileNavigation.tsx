import * as React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ProjectContext } from '../contexts/ProjectContext';
import SettingsModal from './SettingsModal';
import {
    AppLogoIcon,
    HomeIcon,
    LightbulbIcon,
    QuillPenIcon,
    BookOpenIcon,
    SettingsIcon,
    PlusIcon,
    BackIcon,
} from './Icons';

const MobileNavigation: React.FC = () => {
    const { theme, themeClasses } = React.useContext(ProjectContext);
    const location = useLocation();
    const navigate = useNavigate();
    const [moreOpen, setMoreOpen] = React.useState(false);
    const [settingsOpen, setSettingsOpen] = React.useState(false);

    const isEditorRoute = /^\\/novel\\/[^/]+\\/(edit|read)(?:\\/|$)/.test(location.pathname)
        || /^\/idea\/[^/]+\/edit$/.test(location.pathname)
        || /^\/novel\/[^/]+\/sketch\/[^/]+\/edit$/.test(location.pathname)
        || location.pathname === '/working-model';
    const isDark = theme === 'dark';
    const title = location.pathname === '/' ? 'Library'
        : location.pathname.startsWith('/demos') ? 'Idea Box'
        : location.pathname.startsWith('/sketches') ? 'Sketches'
        : location.pathname.startsWith('/create-novel') ? 'New novel'
        : location.pathname.startsWith('/novel/') ? 'Novel workspace'
        : 'StoryVerse';

    const navItems = [
        { to: '/', label: 'Library', Icon: HomeIcon, end: true },
        { to: '/demos', label: 'Ideas', Icon: LightbulbIcon },
        { to: '/sketches', label: 'Sketches', Icon: QuillPenIcon },
    ];

    return (
        <>
            {!isEditorRoute && <header className={`md:hidden z-20 flex h-14 shrink-0 items-center justify-between border-b px-4 ${themeClasses.bgSecondary} ${themeClasses.border} ${themeClasses.text}`}>
                <div className="flex min-w-0 items-center gap-3">
                    {isEditorRoute && (
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            aria-label="Go back"
                            className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
                        >
                            <BackIcon className="h-5 w-5" />
                        </button>
                    )}
                    <AppLogoIcon className={`h-7 w-7 shrink-0 ${themeClasses.logoColor}`} />
                    <span className="truncate text-base font-semibold">{title}</span>
                </div>
                {!isEditorRoute && (
                    <button
                        type="button"
                        onClick={() => navigate('/create-novel')}
                        aria-label="Create a novel"
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${themeClasses.accent} ${themeClasses.accentText}`}
                    >
                        <PlusIcon className="h-5 w-5" />
                    </button>
                )}
            </header>}

            {!isEditorRoute && (
                <nav aria-label="Mobile navigation" className={`md:hidden z-30 grid shrink-0 grid-cols-4 border-t px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 ${themeClasses.bgSecondary} ${themeClasses.border}`}>
                    {navItems.map(({ to, label, Icon, end }) => (
                        <NavLink
                            key={to}
                            to={to}
                            end={end}
                            className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${isActive ? (isDark ? 'text-amber-300' : 'text-blue-700') : themeClasses.textSecondary}`}
                        >
                            {({ isActive }) => (
                                <>
                                    <span className={`grid h-7 min-w-14 place-items-center rounded-full ${isActive ? (isDark ? 'bg-amber-300/15' : 'bg-blue-100') : ''}`}>
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    {label}
                                </>
                            )}
                        </NavLink>
                    ))}
                    <button
                        type="button"
                        onClick={() => setMoreOpen(value => !value)}
                        aria-expanded={moreOpen}
                        className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium ${moreOpen ? (isDark ? 'text-amber-300' : 'text-blue-700') : themeClasses.textSecondary}`}
                    >
                        <span className={`grid h-7 min-w-14 place-items-center rounded-full ${moreOpen ? (isDark ? 'bg-amber-300/15' : 'bg-blue-100') : ''}`}>
                            <BookOpenIcon className="h-5 w-5" />
                        </span>
                        More
                    </button>
                </nav>
            )}

            {moreOpen && (
                <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMoreOpen(false)}>
                    <div className={`absolute bottom-20 right-3 w-56 rounded-2xl border p-2 shadow-2xl ${themeClasses.bgSecondary} ${themeClasses.border}`} onClick={event => event.stopPropagation()}>
                        <NavLink to="/working-model" onClick={() => setMoreOpen(false)} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${themeClasses.text} hover:bg-black/5 dark:hover:bg-white/10`}>
                            <BookOpenIcon className="h-5 w-5" /> Parallel workspace
                        </NavLink>
                        <button type="button" onClick={() => { setMoreOpen(false); setSettingsOpen(true); }} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm ${themeClasses.text} hover:bg-black/5 dark:hover:bg-white/10`}>
                            <SettingsIcon className="h-5 w-5" /> Settings
                        </button>
                    </div>
                </div>
            )}

            <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
        </>
    );
};

export default MobileNavigation;
