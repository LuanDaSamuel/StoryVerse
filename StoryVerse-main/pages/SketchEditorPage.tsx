
import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ProjectContext } from '../contexts/ProjectContext';
import { BackIcon, ChevronLeftIcon, BoldIcon, ItalicIcon, UndoIcon, RedoIcon, ListBulletIcon, OrderedListIcon, BlockquoteIcon, TrashIcon, H1Icon, H2Icon, H3Icon, SearchIcon, LoadingIcon, CheckIcon, ExclamationTriangleIcon, CloseIcon, ChevronRightIcon } from '../components/Icons';
import { enhanceHtml, enhancePlainText, SKETCH_TAG_OPTIONS } from '../constants';
import { NovelSketch } from '../types';
import ConfirmModal from '../components/ConfirmModal';
import { useTranslations } from '../hooks/useTranslations';
import { useTabTitle } from '../hooks/useTabTitle';

const SaveStatusIndicator = () => {
    const { theme, saveStatus } = React.useContext(ProjectContext);
    const t = useTranslations();
    const baseClasses = 'flex items-center space-x-2 text-sm font-sans font-semibold';
    switch (saveStatus) {
        case 'unsaved': return <div className={`${baseClasses} ${theme === 'dark' ? 'text-amber-400' : 'text-amber-600'}`}><span>{t.saveStatusUnsaved}</span></div>;
        case 'saving': return <div className={`${baseClasses} ${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'}`}><LoadingIcon className="w-4 h-4 animate-spin" /><span>{t.saveStatusSaving}</span></div>;
        case 'saved': return <div className={`${baseClasses} ${theme === 'dark' ? 'text-green-400' : 'text-green-600'}`}><CheckIcon className="w-4 h-4" /><span>{t.saveStatusSaved}</span></div>;
        case 'error': return <div className={`${baseClasses} ${theme === 'dark' ? 'text-red-400' : 'text-red-600'}`}><ExclamationTriangleIcon className="w-4 h-4" /><span>{t.saveStatusError}</span></div>;
        default: return null;
    }
};

const FindReplaceModal = ({ isOpen, onClose, editorRef }: { isOpen: boolean, onClose: () => void, editorRef: React.RefObject<HTMLDivElement> }) => {
  const { themeClasses } = React.useContext(ProjectContext);
  const t = useTranslations();
  const [findText, setFindText] = React.useState('');
  const [replaceText, setReplaceText] = React.useState('');
  const [matches, setMatches] = React.useState<HTMLElement[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState(-1);
  const [caseSensitive, setCaseSensitive] = React.useState(false);
  const [wholeWord, setWholeWord] = React.useState(false);
  const debounceTimeout = React.useRef<number | null>(null);

  const clearHighlights = React.useCallback(() => {
    if (!editorRef.current) return;
    editorRef.current.querySelectorAll('.search-highlight, .current-match').forEach(node => {
        const parent = node.parentNode;
        if (parent) {
            while (node.firstChild) parent.insertBefore(node.firstChild, node);
            parent.removeChild(node);
        }
    });
    editorRef.current.normalize();
  }, [editorRef]);

  const handleClose = React.useCallback(() => { clearHighlights(); setFindText(''); setReplaceText(''); setMatches([]); setCurrentIndex(-1); onClose(); }, [clearHighlights, onClose]);
  const highlightMatches = React.useCallback(() => {
    clearHighlights();
    if (!findText || !editorRef.current) { setMatches([]); setCurrentIndex(-1); return; }
    const newMatches: HTMLElement[] = [];
    const walker = document.createTreeWalker(editorRef.current, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
    let flags = 'g'; if (!caseSensitive) flags += 'i'; let pattern = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (wholeWord) pattern = `\\b${pattern}\\b`;
    const regex = new RegExp(pattern, flags);
    textNodes.forEach(node => {
        if (!node.textContent || node.parentElement?.closest('.search-highlight')) return;
        const matchesInNode = [...node.textContent.matchAll(regex)];
        if (matchesInNode.length > 0) {
            let lastIndex = 0;
            const fragment = document.createDocumentFragment();
            matchesInNode.forEach(match => {
                const index = match.index!;
                if (index > lastIndex) fragment.appendChild(document.createTextNode(node.textContent!.slice(lastIndex, index)));
                const span = document.createElement('span'); span.className = 'search-highlight'; span.textContent = match[0]; fragment.appendChild(span); newMatches.push(span); lastIndex = index + match[0].length;
            });
            if (lastIndex < node.textContent.length) fragment.appendChild(document.createTextNode(node.textContent.slice(lastIndex)));
            node.parentNode?.replaceChild(fragment, node);
        }
    });
    setMatches(newMatches); setCurrentIndex(newMatches.length > 0 ? 0 : -1);
  }, [findText, editorRef, clearHighlights, caseSensitive, wholeWord]);

  React.useEffect(() => {
    if (isOpen) { if (debounceTimeout.current) clearTimeout(debounceTimeout.current); debounceTimeout.current = window.setTimeout(highlightMatches, 300); }
    return () => { if (debounceTimeout.current) clearTimeout(debounceTimeout.current); };
  }, [findText, isOpen, highlightMatches, caseSensitive, wholeWord]);

  React.useEffect(() => { matches.forEach((match, index) => { if (index === currentIndex) { match.classList.add('current-match'); match.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else { match.classList.remove('current-match'); } }); }, [currentIndex, matches]);
  const handleNavigate = (direction: 'next' | 'prev') => { if (matches.length === 0) return; setCurrentIndex(prev => (direction === 'next' ? prev + 1 : prev - 1 + matches.length) % matches.length); };
  const handleReplace = () => { if (currentIndex === -1 || matches.length === 0) return; const match = matches[currentIndex]; match.textContent = replaceText; match.classList.remove('search-highlight', 'current-match'); setTimeout(() => { const newMatches = matches.filter(m => m !== match); setMatches(newMatches); if (newMatches.length > 0) { setCurrentIndex(currentIndex % newMatches.length); } else { setCurrentIndex(-1); } editorRef.current?.dispatchEvent(new Event('input', { bubbles: true, cancelable: true })); }, 0); };
  const handleReplaceAll = () => { if (!editorRef.current || matches.length === 0) return; matches.forEach(match => { match.textContent = replaceText; }); editorRef.current.dispatchEvent(new Event('input', { bubbles: true, cancelable: true })); handleClose(); };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 transition-opacity font-sans" onClick={handleClose}>
      <div className={`p-6 rounded-lg shadow-2xl w-full max-w-md m-4 ${themeClasses.bgSecondary} ${themeClasses.accentText} border ${themeClasses.border}`} onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold">{t.findAndReplace}</h2><button onClick={handleClose} className={`p-1 rounded-full hover:${themeClasses.bgTertiary}`} aria-label="Close"><CloseIcon className="w-6 h-6" /></button></div>
        <div className="space-y-4">
          <div className="relative">
            <input type="text" placeholder={t.find} value={findText} onChange={(e) => setFindText(e.target.value)} className={`w-full px-3 py-2 rounded-md ${themeClasses.input} border ${themeClasses.border}`} />
            {findText && <div className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs ${themeClasses.textSecondary}`}>{matches.length > 0 ? `${currentIndex + 1} / ${matches.length}` : '0 matches'}</div>}
          </div>
          <input type="text" placeholder={t.replaceWith} value={replaceText} onChange={(e) => setReplaceText(e.target.value)} className={`w-full px-3 py-2 rounded-md ${themeClasses.input} border ${themeClasses.border}`} />
        </div>
        <div className="flex items-center space-x-4 mt-3">
            <button onClick={() => setCaseSensitive(p => !p)} className={`px-3 py-1 text-xs rounded-md font-semibold ${caseSensitive ? `${themeClasses.accent} ${themeClasses.accentText}` : themeClasses.bgTertiary}`}>{t.caseSensitive}</button>
            <button onClick={() => setWholeWord(p => !p)} className={`px-3 py-1 text-xs rounded-md font-semibold ${wholeWord ? `${themeClasses.accent} ${themeClasses.accentText}` : themeClasses.bgTertiary}`}>{t.wholeWord}</button>
        </div>
        <div className="flex justify-between items-center mt-4">
            <div className="flex items-center space-x-2"><button onClick={() => handleNavigate('prev')} disabled={matches.length === 0} className={`px-3 py-1 rounded-md text-sm font-semibold ${themeClasses.bgTertiary} disabled:opacity-50`}>{t.previous}</button><button onClick={() => handleNavigate('next')} disabled={matches.length === 0} className={`px-3 py-1 rounded-md text-sm font-semibold ${themeClasses.bgTertiary} disabled:opacity-50`}>{t.next}</button></div>
            <div className="flex items-center space-x-2"><button onClick={handleReplace} disabled={currentIndex === -1} className={`px-4 py-2 font-semibold rounded-lg ${themeClasses.bgTertiary} disabled:opacity-50`}>{t.replace}</button><button onClick={handleReplaceAll} disabled={!findText} className={`px-4 py-2 font-semibold rounded-lg ${themeClasses.accent} ${themeClasses.accentText} disabled:opacity-50`}>{t.replaceAll}</button></div>
        </div>
      </div>
    </div>
  );
};

const SketchEditorPage = () => {
    const { novelId, sketchId } = useParams<{ novelId: string; sketchId: string }>();
    const navigate = useNavigate();
    const { projectData, setProjectData, themeClasses } = React.useContext(ProjectContext);
    const t = useTranslations();
    
    const editorRef = React.useRef<HTMLDivElement>(null);
    const editorContentRef = React.useRef<string>("");

    const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
    const [isFocusMode, setIsFocusMode] = React.useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = React.useState(false);
    const [isFindReplaceOpen, setIsFindReplaceOpen] = React.useState(false);
    const [activeFormats, setActiveFormats] = React.useState({ isBold: false, isItalic: false, isUL: false, isOL: false, currentBlock: 'p' });

    const { novel, sketch, novelIndex, sketchIndex } = React.useMemo(() => {
        if (!projectData?.novels || !novelId || !sketchId) return { novel: null, sketch: null, novelIndex: -1, sketchIndex: -1 };
        
        const nIndex = projectData.novels.findIndex(n => n.id === novelId);
        if (nIndex === -1) return { novel: null, sketch: null, novelIndex: -1, sketchIndex: -1 };
        
        const n = projectData.novels[nIndex];
        const sIndex = n.sketches.findIndex(s => s.id === sketchId);
        if (sIndex === -1) return { novel: n, sketch: null, novelIndex: nIndex, sketchIndex: -1 };

        return {
            novel: n,
            sketch: n.sketches[sIndex],
            novelIndex: nIndex,
            sketchIndex: sIndex,
        };
    }, [projectData, novelId, sketchId]);

    useTabTitle(sketch ? sketch.title : 'Sketch Editor', 'sketch');

    const updateSketch = React.useCallback((updates: Partial<Omit<NovelSketch, 'id' | 'createdAt'>>) => {
        if (novelIndex === -1 || sketchIndex === -1) return;

        setProjectData(currentData => {
            if (!currentData || !currentData.novels[novelIndex]) return currentData;
            
            const updatedNovels = [...currentData.novels];
            const novelToUpdate = { ...updatedNovels[novelIndex] };
            const updatedSketches = [...novelToUpdate.sketches];
            
            if (!updatedSketches[sketchIndex]) return currentData;

            let updatedSketch = {
                ...updatedSketches[sketchIndex],
                ...updates,
                updatedAt: new Date().toISOString(),
            };

            if ('content' in updates) {
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = updates.content || '';
                const text = tempDiv.textContent || "";
                updatedSketch.wordCount = text.trim().split(/\s+/).filter(Boolean).length;
            }
            
            updatedSketches[sketchIndex] = updatedSketch;
            
            novelToUpdate.sketches = updatedSketches;
            updatedNovels[novelIndex] = novelToUpdate;
            
            return { ...currentData, novels: updatedNovels };
        });
    }, [novelIndex, sketchIndex, setProjectData]);

    const inputDebounceTimeout = React.useRef<number | null>(null);

    const flushInputChanges = React.useCallback(() => {
        if (inputDebounceTimeout.current !== null) {
            window.clearTimeout(inputDebounceTimeout.current);
            inputDebounceTimeout.current = null;
        }
        if (editorContentRef.current !== null) {
            updateSketch({ content: editorContentRef.current });
        }
    }, [updateSketch]);

    const handleEditorInput = (e: React.FormEvent<HTMLDivElement>) => {
        const newHTML = e.currentTarget.innerHTML;
        editorContentRef.current = newHTML;

        if (inputDebounceTimeout.current !== null) {
            window.clearTimeout(inputDebounceTimeout.current);
        }
        inputDebounceTimeout.current = window.setTimeout(() => {
            if (editorContentRef.current !== null) {
                updateSketch({ content: editorContentRef.current });
            }
        }, 200);
    };
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) return;
        const range = selection.getRangeAt(0);

        if (e.key === 'Tab') {
            e.preventDefault();
            document.execCommand('insertText', false, '    ');
            return;
        }

        if (e.key === '"' || e.key === "'") {
            e.preventDefault();
            const openQuote = e.key === '"' ? '“' : '‘';
            const closeQuote = e.key === '"' ? '”' : '’';

            if (!range.collapsed) {
                const selectedContent = range.extractContents();
                const fragment = document.createDocumentFragment();
                fragment.appendChild(document.createTextNode(openQuote));
                fragment.appendChild(selectedContent);
                fragment.appendChild(document.createTextNode(closeQuote));
                range.insertNode(fragment);
                range.collapse(false);
                selection.removeAllRanges();
                selection.addRange(range);
            } else {
                const { startContainer, startOffset } = range;
                if (!editorRef.current) return;

                let isAtStartOfBlock = false;
                let node: Node | null = startContainer;
                while (node && node.parentNode !== editorRef.current) {
                    node = node.parentNode;
                }
                
                if (editorRef.current.contains(startContainer) && startContainer === editorRef.current && startOffset === 0) {
                     isAtStartOfBlock = true;
                } else if (node && node.nodeType === Node.ELEMENT_NODE) {
                    const rangeToCheck = document.createRange();
                    rangeToCheck.selectNodeContents(node);
                    rangeToCheck.setEnd(startContainer, startOffset);
                    if (rangeToCheck.toString().trim() === '') {
                        isAtStartOfBlock = true;
                    }
                }

                const precedingRange = document.createRange();
                precedingRange.setStart(editorRef.current, 0);
                precedingRange.setEnd(startContainer, startOffset);
                const textBeforeCursor = precedingRange.toString();
                const lastChar = textBeforeCursor.slice(-1);

                // Precise heuristic for opening context (consistent with Chapter/Idea editors)
                const isOpeningContext = isAtStartOfBlock || /[\s\[\(\{\u200B]/.test(lastChar);

                if (e.key === '"') {
                    document.execCommand('insertText', false, isOpeningContext ? '“' : '”');
                } else { // e.key === "'"
                    // Special case for apostrophe (follows a word character)
                    const isApostrophe = !isAtStartOfBlock && /[a-zA-Z\u00C0-\u017F]/.test(lastChar);
                    document.execCommand('insertText', false, (isOpeningContext && !isApostrophe) ? '‘' : '’');
                }
            }
            editorRef.current?.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
            return;
        }

        if (['.', '-'].includes(e.key)) {
            if (range.collapsed && range.startContainer.nodeType === Node.TEXT_NODE) {
                const textNode = range.startContainer as Text;
                const offset = range.startOffset;

                if (e.key === '.' && textNode.textContent?.substring(offset - 2, offset) === '..') {
                    e.preventDefault();
                    range.setStart(textNode, offset - 2);
                    range.deleteContents();
                    const ellipsis = document.createTextNode('…');
                    range.insertNode(ellipsis);
                    // Explicitly move cursor after the inserted ellipsis
                    range.setStartAfter(ellipsis);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                    
                    editorRef.current?.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
                    return;
                }

                if (e.key === '-' && textNode.textContent?.substring(offset - 1, offset) === '-') {
                    e.preventDefault();
                    range.setStart(textNode, offset - 1);
                    range.deleteContents();
                    const emDash = document.createTextNode('—');
                    range.insertNode(emDash);
                    // Explicitly move cursor after the inserted em-dash
                    range.setStartAfter(emDash);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                    
                    editorRef.current?.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
                    return;
                }
            }
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        if (!text) return;

        document.execCommand('insertText', false, text);
    };

    React.useEffect(() => {
        if (editorRef.current && sketch && sketch.content !== editorContentRef.current) {
            const initialContent = sketch.content || '<p><br></p>';
            editorRef.current.innerHTML = enhanceHtml(initialContent);
            editorContentRef.current = initialContent;
        }
    }, [sketchId]);
    
    const updateActiveFormats = React.useCallback(() => {
        const selection = window.getSelection();
        if (!selection?.rangeCount) return;
        let element = selection.anchorNode;
        if (element?.nodeType === 3) element = element.parentNode;
        let blockType = 'p';
        let parent = element as HTMLElement | null;
        while(parent && parent !== editorRef.current) {
            const tag = parent.tagName.toLowerCase();
            if(['h1','h2','h3','blockquote'].includes(tag)) {
                blockType = tag;
                break;
            }
            parent = parent.parentElement;
        }
        setActiveFormats({
            isBold: document.queryCommandState('bold'),
            isItalic: document.queryCommandState('italic'),
            isUL: document.queryCommandState('insertUnorderedList'),
            isOL: document.queryCommandState('insertOrderedList'),
            currentBlock: blockType,
        });
    }, []);

    React.useEffect(() => {
        const editorEl = editorRef.current;
        document.addEventListener('selectionchange', updateActiveFormats);
        editorEl?.addEventListener('keyup', updateActiveFormats);
        editorEl?.addEventListener('mouseup', updateActiveFormats);
        editorEl?.addEventListener('focus', updateActiveFormats);
        return () => {
            document.removeEventListener('selectionchange', updateActiveFormats);
            editorEl?.removeEventListener('keyup', updateActiveFormats);
            editorEl?.removeEventListener('mouseup', updateActiveFormats);
            editorEl?.removeEventListener('focus', updateActiveFormats);
        };
    }, [updateActiveFormats]);

    const applyCommand = (e: React.MouseEvent<HTMLButtonElement>, command: string, value?: string) => {
        e.preventDefault();
        document.execCommand(command, false, value);
        editorRef.current?.focus();
        updateActiveFormats();
    };

    const applyBlockFormat = (e: React.MouseEvent<HTMLButtonElement>, format: string) => {
        e.preventDefault();
        const currentBlock = activeFormats.currentBlock;
        const formatToApply = currentBlock === format ? 'p' : format;
        document.execCommand('formatBlock', false, formatToApply);
        editorRef.current?.focus();
        updateActiveFormats();
    };
    
    const handleTagClick = (tag: string) => {
        if (!sketch) return;
        const currentTags = sketch.tags || [];
        const newTags = currentTags.includes(tag)
            ? currentTags.filter(t => t !== tag)
            : [...currentTags, tag].slice(0, 6);
        updateSketch({ tags: newTags });
    };

    const handleDelete = () => {
        if (!sketch || novelIndex === -1) return;
        setProjectData(currentData => {
            if (!currentData) return null;
            const updatedNovels = [...currentData.novels];
            const novelToUpdate = { ...updatedNovels[novelIndex] };
            novelToUpdate.sketches = novelToUpdate.sketches.filter(s => s.id !== sketch.id);
            updatedNovels[novelIndex] = novelToUpdate;
            return { ...currentData, novels: updatedNovels };
        });
        navigate('/sketches');
    };

    if (!novel || !sketch) {
        return (
            <div className={`flex h-full items-center justify-center ${themeClasses.bg}`}>
                <p>{t.loading}...</p>
            </div>
        );
    }

    return (
        <>
            <div className={`flex h-full min-h-0 ${themeClasses.bg} ${themeClasses.text}`}>
                {isSidebarOpen && <button aria-label="Close sketch details" onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 bg-black/40 z-30 cursor-default" />}
                <main className="relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                    <header className={`sticky top-0 z-20 shrink-0 border-b ${themeClasses.border} ${themeClasses.bg}/95 backdrop-blur-xl`}>
                        <div className="flex items-center justify-between gap-3 px-4 sm:px-7 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <button onClick={() => navigate('/sketches')} className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${themeClasses.bgTertiary} hover:opacity-80 transition-opacity`}>
                                    <BackIcon className="w-4 h-4" /><span className="hidden sm:inline">{t.returnToSketches}</span>
                                </button>
                                <div className="min-w-0">
                                    <p className={`text-[11px] uppercase tracking-[0.16em] font-semibold ${themeClasses.textSecondary}`}>{enhancePlainText(novel.title)}</p>
                                    <input
                                        aria-label="Sketch title"
                                        type="text"
                                        value={sketch.title}
                                        onChange={e => updateSketch({ title: e.target.value })}
                                        onBlur={e => updateSketch({ title: enhancePlainText(e.target.value) })}
                                        placeholder={t.sketchTitlePlaceholder}
                                        className={`w-full min-w-0 bg-transparent outline-none text-lg sm:text-xl font-bold ${themeClasses.text} placeholder:opacity-40`}
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <SaveStatusIndicator />
                                <button onClick={() => { setIsFocusMode(value => !value); setIsSidebarOpen(false); }} className={`hidden sm:inline-flex items-center rounded-xl px-3 py-2 text-xs font-semibold ${themeClasses.bgTertiary} hover:opacity-80 transition-opacity`} aria-pressed={isFocusMode}>{isFocusMode ? 'Exit focus' : 'Focus mode'}</button>
                                <button
                                    onClick={() => setIsSidebarOpen(value => !value)}
                                    aria-label="Toggle sketch details"
                                    aria-expanded={isSidebarOpen}
                                    className={`rounded-xl p-2.5 ${themeClasses.bgTertiary} hover:opacity-80 transition-opacity`}
                                >
                                    {isSidebarOpen ? <ChevronRightIcon className="w-5 h-5" /> : <ChevronLeftIcon className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>
                    </header>

                    <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 lg:px-10 py-6 sm:py-9">
                        <div className={`mx-auto w-full ${isFocusMode ? 'max-w-3xl' : 'max-w-5xl'}`}>
                            <div className={`rounded-2xl border ${themeClasses.border} ${themeClasses.bgSecondary} shadow-sm overflow-hidden`}>
                                <div className={`flex items-center justify-between gap-3 px-5 sm:px-8 py-3 border-b ${themeClasses.border} ${themeClasses.bgTertiary}/50`}>
                                    <span className={`text-xs font-semibold uppercase tracking-[0.16em] ${themeClasses.textSecondary}`}>Draft page</span>
                                    <span className={`text-xs ${themeClasses.textSecondary}`}>A private space for unfinished writing</span>
                                </div>
                                <div className="px-4 sm:px-10 lg:px-16 py-6 sm:py-12">
                                    <div
                                        ref={editorRef}
                                        contentEditable
                                        spellCheck={true}
                                        suppressContentEditableWarning
                                        role="textbox"
                                        aria-label="Sketch writing canvas"
                                        aria-multiline="true"
                                        onInput={handleEditorInput}
                                        onKeyDown={handleKeyDown}
                                        onPaste={handlePaste}
                                        onBlur={flushInputChanges}
                                        className={`w-full min-h-[58vh] outline-none story-content leading-[1.9] ${themeClasses.text} selection:bg-indigo-500/25`}
                                        style={{ fontSize: `${projectData?.settings?.baseFontSize || 18}px`, overflowWrap: 'anywhere' }}
                                    />
                                </div>
                            </div>
                            {!isFocusMode && <p className={`mt-3 px-1 text-xs ${themeClasses.textSecondary}`}>Keep rough scenes, character notes, dialogue experiments, and worldbuilding fragments here until they are ready for a chapter.</p>}
                        </div>
                    </div>

                    <div className="sticky bottom-0 shrink-0 z-20 px-2 pb-[max(env(safe-area-inset-bottom),8px)] sm:px-6 sm:pb-5 pointer-events-none">
                        <div className="mx-auto w-fit max-w-full pointer-events-auto overflow-x-auto">
                            <div className={`flex flex-wrap items-center justify-center gap-1 rounded-2xl border ${themeClasses.border} ${themeClasses.bgSecondary}/95 backdrop-blur-xl shadow-xl p-1.5`}>
                                <div className="flex items-center gap-0.5">
                                    <button onMouseDown={e => e.preventDefault()} title="Bold" aria-label="Bold" onClick={e => applyCommand(e, 'bold')} className={`p-2.5 rounded-xl hover:opacity-75 ${activeFormats.isBold ? themeClasses.accent : ''} ${activeFormats.isBold ? themeClasses.accentText : ''}`}><BoldIcon className="w-4 h-4"/></button>
                                    <button onMouseDown={e => e.preventDefault()} title="Italic" aria-label="Italic" onClick={e => applyCommand(e, 'italic')} className={`p-2.5 rounded-xl hover:opacity-75 ${activeFormats.isItalic ? themeClasses.accent : ''} ${activeFormats.isItalic ? themeClasses.accentText : ''}`}><ItalicIcon className="w-4 h-4"/></button>
                                    <button onMouseDown={e => e.preventDefault()} title="Underline" aria-label="Underline" onClick={e => applyCommand(e, 'underline')} className="px-3 py-2.5 rounded-xl text-sm font-bold underline hover:opacity-75">U</button>
                                    <button onMouseDown={e => e.preventDefault()} title="Strikethrough" aria-label="Strikethrough" onClick={e => applyCommand(e, 'strikeThrough')} className="px-3 py-2.5 rounded-xl text-sm font-bold line-through hover:opacity-75">S</button>
                                </div>
                                <span className={`h-7 w-px ${themeClasses.border} border-l mx-1`} />
                                <select onMouseDown={e => e.stopPropagation()} aria-label="Text style" value={activeFormats.currentBlock} onChange={e => { const format = e.target.value; document.execCommand('formatBlock', false, format); editorRef.current?.focus(); updateActiveFormats(); }} className={`max-w-[116px] rounded-xl px-2 py-2.5 text-xs font-semibold outline-none ${themeClasses.bgTertiary} ${themeClasses.text}`}>
                                    <option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="blockquote">Quote</option>
                                </select>
                                <div className="flex items-center gap-0.5">
                                    <button onMouseDown={e => e.preventDefault()} title="Bulleted list" aria-label="Bulleted list" onClick={e => applyCommand(e, 'insertUnorderedList')} className={`p-2.5 rounded-xl hover:opacity-75 ${activeFormats.isUL ? themeClasses.accent : ''}`}><ListBulletIcon className="w-4 h-4"/></button>
                                    <button onMouseDown={e => e.preventDefault()} title="Numbered list" aria-label="Numbered list" onClick={e => applyCommand(e, 'insertOrderedList')} className={`p-2.5 rounded-xl hover:opacity-75 ${activeFormats.isOL ? themeClasses.accent : ''}`}><OrderedListIcon className="w-4 h-4"/></button>
                                </div>
                                <label title="Text colour" className={`relative flex items-center justify-center w-9 h-9 rounded-xl cursor-pointer hover:opacity-75 ${themeClasses.bgTertiary}`}>
                                    <span className="text-sm font-black">A</span><input onMouseDown={e => e.stopPropagation()} aria-label="Text colour" type="color" defaultValue="#6366f1" onChange={e => { document.execCommand('foreColor', false, e.target.value); editorRef.current?.focus(); }} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                                </label>
                                <select aria-label="Text size" defaultValue="3" onChange={e => { document.execCommand('fontSize', false, e.target.value); editorRef.current?.focus(); }} className={`max-w-[92px] rounded-xl px-2 py-2.5 text-xs font-semibold outline-none ${themeClasses.bgTertiary} ${themeClasses.text}`}>
                                    <option value="2">Small</option><option value="3">Normal</option><option value="4">Large</option><option value="5">XL</option>
                                </select>
                                <div className="flex items-center gap-0.5">
                                    <button onMouseDown={e => e.preventDefault()} title="Highlight" aria-label="Highlight" onClick={e => applyCommand(e, 'hiliteColor', '#fef08a')} className="px-2.5 py-2 rounded-xl text-xs font-bold bg-yellow-200 text-yellow-900 hover:opacity-75">H</button>
                                    <button onMouseDown={e => e.preventDefault()} title="Align left" aria-label="Align left" onClick={e => applyCommand(e, 'justifyLeft')} className="px-2.5 py-2 rounded-xl text-xs font-bold hover:opacity-75">≡</button>
                                    <button onMouseDown={e => e.preventDefault()} title="Center" aria-label="Center" onClick={e => applyCommand(e, 'justifyCenter')} className="px-2.5 py-2 rounded-xl text-xs font-bold hover:opacity-75">≋</button>
                                    <button onMouseDown={e => e.preventDefault()} title="Align right" aria-label="Align right" onClick={e => applyCommand(e, 'justifyRight')} className="px-2.5 py-2 rounded-xl text-xs font-bold hover:opacity-75">☰</button>
                                </div>
                                <span className={`h-7 w-px ${themeClasses.border} border-l mx-1`} />
                                <div className="flex items-center gap-0.5">
                                    <button onMouseDown={e => e.preventDefault()} title="Find and replace" aria-label="Find and replace" onClick={() => setIsFindReplaceOpen(true)} className="p-2.5 rounded-xl hover:opacity-75"><SearchIcon className="w-4 h-4"/></button>
                                    <button onMouseDown={e => e.preventDefault()} title="Undo" aria-label="Undo" onClick={e => applyCommand(e, 'undo')} className="p-2.5 rounded-xl hover:opacity-75"><UndoIcon className="w-4 h-4"/></button>
                                    <button onMouseDown={e => e.preventDefault()} title="Redo" aria-label="Redo" onClick={e => applyCommand(e, 'redo')} className="p-2.5 rounded-xl hover:opacity-75"><RedoIcon className="w-4 h-4"/></button>
                                </div>
                                <span className={`hidden sm:block h-7 w-px ${themeClasses.border} border-l mx-1`} />
                                <span className={`px-3 text-xs font-semibold whitespace-nowrap ${themeClasses.textSecondary}`} aria-live="polite">{((sketch && sketch.wordCount) || 0).toLocaleString()} {t.wordsCount}</span>
                            </div>
                        </div>
                    </div>
                </main>

                {!isFocusMode && <aside className={`fixed top-0 right-0 h-full w-[min(21rem,88vw)] z-40 border-l ${themeClasses.border} ${themeClasses.bgSecondary} shadow-2xl transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
                    <div className={`px-5 py-4 flex justify-between items-center border-b ${themeClasses.border}`}>
                        <div><p className={`text-[11px] uppercase tracking-[0.16em] font-semibold ${themeClasses.textSecondary}`}>Workspace</p><h2 className="font-bold text-lg">{t.sketchDetails}</h2></div>
                        <button onClick={() => setIsSidebarOpen(false)} aria-label="Close details" className={`p-2 rounded-xl ${themeClasses.bgTertiary}`}><ChevronRightIcon className="w-5 h-5"/></button>
                    </div>
                    <div className="p-5 space-y-7 overflow-y-auto h-[calc(100%-4.5rem)]">
                        <section><h3 className={`mb-2 text-xs font-bold uppercase tracking-wider ${themeClasses.textSecondary}`}>{t.novel}</h3><p className={`rounded-xl px-3 py-3 ${themeClasses.bgTertiary}`}>{enhancePlainText(novel.title)}</p></section>
                        <section><div className="flex items-center justify-between mb-3"><h3 className={`text-xs font-bold uppercase tracking-wider ${themeClasses.textSecondary}`}>{t.tags}</h3><span className={`text-xs ${themeClasses.textSecondary}`}>{sketch.tags.length}/6</span></div><div className="flex flex-wrap gap-2">{SKETCH_TAG_OPTIONS.map(tag_item => <button key={tag_item} onClick={() => handleTagClick(tag_item)} className={`px-3 py-1.5 text-xs rounded-full font-semibold border transition-colors ${sketch.tags.includes(tag_item) ? `${themeClasses.accent} ${themeClasses.accentText} border-transparent` : `${themeClasses.bgTertiary} ${themeClasses.textSecondary} ${themeClasses.border} hover:opacity-75`}`}>{tag_item}</button>)}</div></section>
                        <section><h3 className={`mb-2 text-xs font-bold uppercase tracking-wider ${themeClasses.textSecondary}`}>Document stats</h3><div className={`rounded-xl p-4 ${themeClasses.bgTertiary}`}><p className="text-2xl font-bold tabular-nums">{(sketch.wordCount || 0).toLocaleString()}</p><p className={`text-xs ${themeClasses.textSecondary}`}>{t.wordsCount}</p></div></section>
                        <section><h3 className={`mb-2 text-xs font-bold uppercase tracking-wider ${themeClasses.textSecondary}`}>{t.actions}</h3><button onClick={() => setIsDeleteConfirmOpen(true)} className="w-full flex items-center gap-3 text-left px-4 py-3 rounded-xl font-semibold bg-red-600/10 text-red-500 hover:bg-red-600/15 transition-colors"><TrashIcon className="w-5 h-5"/><span>{t.deleteSketch}</span></button></section>
                    </div>
                </aside>}
            </div>
            <FindReplaceModal isOpen={isFindReplaceOpen} onClose={() => setIsFindReplaceOpen(false)} editorRef={editorRef} />
            <ConfirmModal isOpen={isDeleteConfirmOpen} onClose={() => setIsDeleteConfirmOpen(false)} onConfirm={handleDelete} title={t.deleteSketchTitle(sketch.title)} message={t.deleteSketchMessage} />
        </>
    );
};

export default SketchEditorPage;
