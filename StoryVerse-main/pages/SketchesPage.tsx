import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectContext } from '../contexts/ProjectContext';
import { NovelSketch, AggregatedSketch } from '../types';
import { enhancePlainText } from '../constants';
import { PlusIcon, SearchIcon } from '../components/Icons';
import ConfirmModal from '../components/ConfirmModal';
import SelectNovelModal from '../components/SelectNovelModal';
import { useTranslations } from '../hooks/useTranslations';
import { useTabTitle } from '../hooks/useTabTitle';

const SketchesPage = () => {
    const { projectData, setProjectData, themeClasses } = React.useContext(ProjectContext);
    const navigate = useNavigate();
    const t = useTranslations();
    useTabTitle(t.sketches || 'Sketches', 'sketch');
    
    const [isCreatingSketch, setIsCreatingSketch] = React.useState(false);
    const [sketchToDelete, setSketchToDelete] = React.useState<AggregatedSketch | null>(null);
    const [searchQuery, setSearchQuery] = React.useState('');

    const novels = React.useMemo(() => projectData?.novels || [], [projectData]);
    
    const allSketches: AggregatedSketch[] = React.useMemo(() => {
        return novels.flatMap(novel => 
            novel.sketches.map(sketch => ({
                ...sketch,
                novelId: novel.id,
                novelTitle: novel.title
            }))
        ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }, [novels]);

    const filteredSketches = React.useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase();
        if (!query) return allSketches;
        return allSketches.filter(sketch => [sketch.title, sketch.novelTitle, sketch.tags.join(' '), getSnippet(sketch.content)].join(' ').toLocaleLowerCase().includes(query));
    }, [allSketches, searchQuery]);

    const novelsForDropdown = React.useMemo(() => novels.map(n => ({ id: n.id, title: n.title })), [novels]);

    const handleCreateSketch = (selectedNovelId: string) => {
        if (!selectedNovelId) return;
    
        const now = new Date().toISOString();
        const newSketch: NovelSketch = {
            id: crypto.randomUUID(),
            title: 'Untitled Sketch',
            content: '<p><br></p>',
            wordCount: 0,
            tags: [],
            createdAt: now,
            updatedAt: now,
        };
    
        setProjectData(currentData => {
            if (!currentData) return null;
            const novelIndex = currentData.novels.findIndex(n => n.id === selectedNovelId);
            if (novelIndex === -1) return currentData;
    
            const updatedNovels = [...currentData.novels];
            const novelToUpdate = { ...updatedNovels[novelIndex] };
            
            novelToUpdate.sketches = [newSketch, ...novelToUpdate.sketches];
            updatedNovels[novelIndex] = novelToUpdate;
            
            return { ...currentData, novels: updatedNovels };
        });
    
        setIsCreatingSketch(false);
        navigate(`/novel/${selectedNovelId}/sketch/${newSketch.id}/edit`);
    };

    const handleDeleteSketch = () => {
        if (!sketchToDelete) return;
        setProjectData(currentData => {
            if (!currentData) return null;
            const novelIndex = currentData.novels.findIndex(n => n.id === sketchToDelete.novelId);
            if (novelIndex === -1) return currentData;

            const updatedNovels = [...currentData.novels];
            const currentNovel = { ...updatedNovels[novelIndex] };
            currentNovel.sketches = currentNovel.sketches.filter(s => s.id !== sketchToDelete.id);
            updatedNovels[novelIndex] = currentNovel;
            return { ...currentData, novels: updatedNovels };
        });
        setSketchToDelete(null);
    };
    
    const getSnippet = (html: string) => {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        const text = tempDiv.textContent || '';
        if (!text.trim()) return t.emptySketch;
        return text.trim().substring(0, 100) + (text.length > 100 ? '...' : '');
    };

    return (
        <div className={`p-3 sm:p-6 md:p-12 pb-8 ${themeClasses.bg} min-h-full`}>
            <div className="flex flex-col gap-5 mb-8">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div>
                        <p className={`text-xs font-bold uppercase tracking-[0.18em] ${themeClasses.textSecondary}`}>Your creative workspace</p>
                        <h1 className={`text-3xl md:text-4xl font-bold mt-1 ${themeClasses.text}`}>{t.sketches}</h1>
                        <p className={`mt-2 text-sm ${themeClasses.textSecondary}`}>Collect scene drafts, character notes, and loose ideas in one place.</p>
                    </div>
                    <button onClick={() => setIsCreatingSketch(true)} className={`w-full sm:w-auto justify-center inline-flex items-center gap-2 px-5 py-3 font-semibold rounded-xl shadow-sm ${themeClasses.accent} ${themeClasses.accentText} hover:opacity-90 disabled:opacity-50 transition-opacity`} disabled={novels.length === 0} title={novels.length === 0 ? t.createNovelFirst : t.createNewSketch}>
                        <PlusIcon className="w-5 h-5" /><span>{t.newSketch}</span>
                    </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                    <label className={`flex items-center gap-3 flex-1 max-w-xl rounded-xl border px-4 py-3 ${themeClasses.border} ${themeClasses.bgSecondary}`}>
                        <SearchIcon className={`w-5 h-5 shrink-0 ${themeClasses.textSecondary}`} />
                        <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search sketches, novels, tags..." className={`w-full bg-transparent outline-none text-sm ${themeClasses.text} placeholder:opacity-50`} />
                        {searchQuery && <button onClick={() => setSearchQuery('')} className={`text-xs font-semibold ${themeClasses.textSecondary}`}>Clear</button>}
                    </label>
                    <span className={`text-xs font-semibold ${themeClasses.textSecondary}`}>{filteredSketches.length} {filteredSketches.length === 1 ? 'sketch' : 'sketches'}</span>
                </div>
            </div>
            
            {allSketches.length === 0 ? (
                 <div className={`p-8 md:p-12 h-full flex flex-col items-center justify-center -mt-16`}>
                    <div className={`w-full max-w-3xl p-8 text-center rounded-lg ${themeClasses.bgSecondary}`}>
                        <h2 className={`text-2xl font-bold mb-2 ${themeClasses.accentText}`}>{t.noSketchesYet}</h2>
                        <p className={`${themeClasses.accentText} opacity-80`}>
                            {novels.length === 0 ? t.noSketchesHintNovel : t.noSketchesHint}
                        </p>
                    </div>
                </div>
            ) : filteredSketches.length === 0 ? (
                <div className={`rounded-2xl border border-dashed ${themeClasses.border} ${themeClasses.bgSecondary} p-10 text-center`}>
                    <h2 className={`text-lg font-bold ${themeClasses.text}`}>No matching sketches</h2>
                    <p className={`mt-1 text-sm ${themeClasses.textSecondary}`}>Try another title, novel name, or tag.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
                    {filteredSketches.map(sketch => (
                        <div 
                            key={sketch.id} 
                            className={`group relative p-5 rounded-2xl border flex flex-col cursor-pointer transition-all duration-200 hover:shadow-lg hover:-translate-y-1 hover:border-indigo-400/50 ${themeClasses.bgSecondary}`}
                            onClick={() => navigate(`/novel/${sketch.novelId}/sketch/${sketch.id}/edit`)}
                        >
                            <div className="flex-grow">
                                <div className="flex items-center justify-between gap-3 mb-2"><p className={`text-[11px] font-bold uppercase tracking-[0.14em] truncate ${themeClasses.textSecondary}`}>{enhancePlainText(sketch.novelTitle)}</p><span className={`text-[10px] shrink-0 ${themeClasses.textSecondary}`}>{new Date(sketch.updatedAt).toLocaleDateString()}</span></div>
                                <h3 className={`font-bold text-xl mb-2 group-hover:text-indigo-500 transition-colors ${themeClasses.accentText}`}>{enhancePlainText(sketch.title) || 'Untitled Sketch'}</h3>
                                <div className="flex flex-wrap gap-1.5 my-2">
                                    {sketch.tags.map(tag => (
                                        <span key={tag} className={`px-2 py-0.5 text-xs rounded-full font-semibold ${themeClasses.accent} ${themeClasses.accentText}`}>{tag}</span>
                                    ))}
                                </div>
                                <p className={`text-sm mt-3 leading-relaxed line-clamp-4 ${themeClasses.textSecondary}`}>
                                    {getSnippet(sketch.content)}
                                </p>
                            </div>
                             <div className="mt-4 pt-3 border-t border-inherit">
                                <span className={`text-xs font-semibold ${themeClasses.textSecondary}`}>
                                    {(sketch.wordCount || 0).toLocaleString()} {t.wordsCount}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <SelectNovelModal
                isOpen={isCreatingSketch}
                onClose={() => setIsCreatingSketch(false)}
                onConfirm={handleCreateSketch}
                novels={novelsForDropdown}
            />
            <ConfirmModal
                isOpen={!!sketchToDelete}
                onClose={() => setSketchToDelete(null)}
                onConfirm={handleDeleteSketch}
                title={t.deleteSketchTitle(sketchToDelete?.title || '')}
                message={t.deleteSketchMessage}
            />
        </div>
    );
};

export default SketchesPage;