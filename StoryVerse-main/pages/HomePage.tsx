import * as React from 'react';
import { Link } from 'react-router-dom';
import { ProjectContext } from '../contexts/ProjectContext';
import { enhancePlainText } from '../constants';
import { Novel } from '../types';
import { useTranslations } from '../hooks/useTranslations';
import { useTabTitle } from '../hooks/useTabTitle';
import { SearchIcon } from '../components/Icons';

type LibraryView = 'name' | 'tag' | 'starred';

const StarIcon = ({ filled = false, className = 'w-5 h-5' }: { filled?: boolean; className?: string }) => (
    <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="m11.48 3.5 2.47 5.01 5.53.8-4 3.9.94 5.5-4.94-2.6-4.95 2.6.95-5.5-4-3.9 5.52-.8 2.48-5.01Z" />
    </svg>
);

const HomePage = () => {
    const { projectData, setProjectData, themeClasses } = React.useContext(ProjectContext);
    const t = useTranslations();
    useTabTitle('Home', 'home');

    const [view, setView] = React.useState<LibraryView>('name');
    const [searchQuery, setSearchQuery] = React.useState('');
    const novels = projectData?.novels || [];

    const filteredNovels = React.useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase();
        return novels.filter((novel) => {
            if (view === 'starred' && !novel.isStarred) return false;
            if (!query) return true;
            return [
                novel.title,
                novel.description,
                ...novel.tags,
            ].some((value) => value?.toLocaleLowerCase().includes(query));
        });
    }, [novels, searchQuery, view]);

    const sortedNovels = React.useMemo(
        () => [...filteredNovels].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' })),
        [filteredNovels]
    );

    const tagGroups = React.useMemo(() => {
        const groups = new Map<string, Novel[]>();
        sortedNovels.forEach((novel) => {
            const tags = novel.tags.length > 0 ? novel.tags : ['Untagged'];
            tags.forEach((tag) => {
                const group = groups.get(tag) || [];
                group.push(novel);
                groups.set(tag, group);
            });
        });
        return [...groups.entries()].sort(([a], [b]) => {
            if (a === 'Untagged') return 1;
            if (b === 'Untagged') return -1;
            return a.localeCompare(b, undefined, { sensitivity: 'base' });
        });
    }, [sortedNovels]);

    const toggleStar = (event: React.MouseEvent<HTMLButtonElement>, novelId: string) => {
        event.preventDefault();
        event.stopPropagation();
        setProjectData((current) => {
            if (!current) return current;
            return {
                ...current,
                novels: current.novels.map((novel) =>
                    novel.id === novelId ? { ...novel, isStarred: !novel.isStarred } : novel
                ),
            };
        });
    };

    const renderNovelCard = (novel: Novel) => {
        const latestChapter = novel.chapters.length > 0
            ? novel.chapters.reduce((latest, current) =>
                new Date(current.updatedAt) > new Date(latest.updatedAt) ? current : latest
            )
            : null;
        const linkTo = latestChapter
            ? `/novel/${novel.id}/edit/${latestChapter.id}`
            : `/novel/${novel.id}`;

        return (
            <article
                key={novel.id}
                className={`group relative flex flex-col rounded-xl overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl ${themeClasses.bgSecondary}`}
            >
                <Link to={linkTo} className="flex flex-col flex-1 min-w-0">
                    <div className={`relative w-full aspect-[5/3] sm:aspect-[3/4] flex-shrink-0 ${themeClasses.bgTertiary}`}>
                        {novel.coverImage ? (
                            <img src={novel.coverImage} alt={novel.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        ) : (
                            <div className={`w-full h-full flex items-center justify-center p-4 text-center ${themeClasses.accentText} opacity-70 text-sm font-semibold`}>
                                <span>{enhancePlainText(novel.title)}</span>
                            </div>
                        )}
                    </div>
                    <div className="p-4 flex flex-col flex-grow">
                        <h3 className={`font-bold text-xl ${themeClasses.accentText} min-h-[3.5rem] break-words`} title={novel.title}>
                            {enhancePlainText(novel.title)}
                        </h3>
                        <div className="flex flex-wrap gap-2 mt-auto pt-3">
                            {novel.tags.map((tag) => (
                                <span key={tag} className={`px-2 py-0.5 text-xs rounded-full font-semibold ${themeClasses.accent} ${themeClasses.accentText}`}>
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </div>
                </Link>
                <button
                    type="button"
                    onClick={(event) => toggleStar(event, novel.id)}
                    aria-label={novel.isStarred ? `Remove ${novel.title} from starred novels` : `Add ${novel.title} to starred novels`}
                    aria-pressed={!!novel.isStarred}
                    title={novel.isStarred ? 'Remove from starred' : 'Add to starred'}
                    className={`absolute top-3 right-3 z-10 rounded-full p-2 shadow-lg backdrop-blur-sm transition-colors ${novel.isStarred ? 'bg-amber-400 text-amber-950' : 'bg-black/55 text-white hover:bg-black/75'}`}
                >
                    <StarIcon filled={!!novel.isStarred} />
                </button>
                {novel.description && (
                    <div className="pointer-events-none absolute inset-0 p-6 bg-black/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center text-center">
                        <p className="text-white text-base line-clamp-[12]">{enhancePlainText(novel.description)}</p>
                    </div>
                )}
            </article>
        );
    };

    if (novels.length === 0) {
        return (
            <div className={`p-4 sm:p-8 md:p-12 ${themeClasses.bg} h-full flex flex-col items-center justify-center`}>
                <div className={`w-full max-w-3xl p-8 text-center rounded-lg ${themeClasses.bgSecondary}`}>
                    <h2 className={`text-2xl font-bold mb-2 ${themeClasses.accentText}`}>{t.noNovelsYet}</h2>
                    <p className={`${themeClasses.accentText} opacity-80`}>{t.noNovelsHint}</p>
                </div>
            </div>
        );
    }

    const tabClass = (active: boolean) =>
        `px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${active ? `${themeClasses.accent} ${themeClasses.accentText}` : `${themeClasses.bgSecondary} ${themeClasses.textSecondary} hover:opacity-80`}`;

    return (
        <div className={`min-h-full p-4 sm:p-8 md:p-10 ${themeClasses.bg}`}>
            <div className="flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div>
                        <h1 className={`text-3xl font-bold ${themeClasses.text}`}>{t.homePage}</h1>
                        <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>{novels.length} {novels.length === 1 ? 'novel' : 'novels'} in your library</p>
                    </div>
                    <div className={`relative w-full sm:max-w-sm`}>
                        <SearchIcon className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${themeClasses.textSecondary}`} />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder="Search by title, description, or tag..."
                            aria-label="Search novels"
                            className={`w-full rounded-xl border py-3 pl-10 pr-4 outline-none focus:ring-2 focus:ring-current/20 ${themeClasses.input} ${themeClasses.border} ${themeClasses.text}`}
                        />
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Novel library views">
                    <button type="button" role="tab" aria-selected={view === 'name'} onClick={() => setView('name')} className={tabClass(view === 'name')}>By name</button>
                    <button type="button" role="tab" aria-selected={view === 'tag'} onClick={() => setView('tag')} className={tabClass(view === 'tag')}>By tag</button>
                    <button type="button" role="tab" aria-selected={view === 'starred'} onClick={() => setView('starred')} className={tabClass(view === 'starred')}>
                        <span className="inline-flex items-center gap-2"><StarIcon filled className="w-4 h-4" /> Starred <span className="opacity-70">({novels.filter((novel) => novel.isStarred).length})</span></span>
                    </button>
                </div>

                {filteredNovels.length === 0 ? (
                    <div className={`rounded-xl border border-dashed p-10 text-center ${themeClasses.border} ${themeClasses.bgSecondary}`}>
                        <p className={`font-semibold ${themeClasses.text}`}>{searchQuery ? 'No novels match your search.' : 'No starred novels yet.'}</p>
                        <p className={`mt-2 text-sm ${themeClasses.textSecondary}`}>{searchQuery ? 'Try another title, description, or tag.' : 'Select the star on a novel cover to add it here.'}</p>
                    </div>
                ) : view === 'tag' ? (
                    <div className="space-y-10">
                        {tagGroups.map(([tag, groupNovels]) => (
                            <section key={tag}>
                                <div className="flex items-center gap-3 mb-4">
                                    <h2 className={`text-lg font-bold ${themeClasses.text}`}>{tag}</h2>
                                    <span className={`text-xs px-2 py-1 rounded-full ${themeClasses.bgTertiary} ${themeClasses.textSecondary}`}>{groupNovels.length}</span>
                                </div>
                                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6">
                                    {groupNovels.map(renderNovelCard)}
                                </div>
                            </section>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6">
                        {sortedNovels.map(renderNovelCard)}
                    </div>
                )}
            </div>
        </div>
    );
};

export default HomePage;
