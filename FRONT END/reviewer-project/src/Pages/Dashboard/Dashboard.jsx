import React, { useEffect, useMemo, useRef, useState } from 'react';
import ChatWidget from './ChatWidget';
import {
  ArrowLeft,
  Bot,
  Brain,
  Check,
  ChevronDown,
  Copy,
  Edit3,
  FileText,
  Flame,
  ImagePlus,
  LayoutGrid,
  Link2,
  Library,
  Loader2,
  LogOut,
  Medal,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  User,
  Wand2,
  X,
} from 'lucide-react';

const API_BASE = '/api';
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const MATERIAL_META = {
  flashcards: {
    label: 'Flashcards',
    emoji: '🧠',
    colors: ['bg-[#ffeb99]', 'bg-[#ffd6a5]', 'bg-[#fef08a]', 'bg-[#fde68a]'],
    itemLabel: 'Cards',
    emptyLabel: 'No flashcards yet.',
  },
  quiz: {
    label: 'Quiz',
    emoji: '📝',
    colors: ['bg-teal-300', 'bg-[#93c5fd]', 'bg-[#a7f3d0]', 'bg-[#bae6fd]'],
    itemLabel: 'Questions',
    emptyLabel: 'No quiz questions yet.',
  },
  reviewer: {
    label: 'Reviewer',
    emoji: '📚',
    colors: ['bg-pink-300', 'bg-[#e9d5ff]', 'bg-[#fbcfe8]', 'bg-[#fecdd3]'],
    itemLabel: 'Sections',
    emptyLabel: 'No reviewer content yet.',
  },
};

const MATERIAL_OPTIONS = [
  { value: 'flashcards', label: '🧠 Flashcard Deck' },
  { value: 'quiz', label: '📝 Multiple Choice Quiz' },
  { value: 'reviewer', label: '📚 Study Reviewer Document' },
];

const PAGE_ANIM_STYLES = `
  @keyframes pageExit {
    from { opacity: 1; transform: translateY(0px) scale(1); }
    to { opacity: 0; transform: translateY(-18px) scale(0.97); }
  }
  @keyframes pageEnter {
    from { opacity: 0; transform: translateY(22px) scale(0.97); }
    to { opacity: 1; transform: translateY(0px) scale(1); }
  }
  @keyframes cardPop {
    from { opacity: 0; transform: translateY(16px) scale(0.96); }
    to { opacity: 1; transform: translateY(0px) scale(1); }
  }
  @keyframes pulseIn {
    0% { transform: scale(0.96); }
    60% { transform: scale(1.02); }
    100% { transform: scale(1); }
  }
`;

function getMaterialMeta(type) {
  return MATERIAL_META[type] ?? MATERIAL_META.flashcards;
}

function decorateMaterial(material) {
  const meta = getMaterialMeta(material.type);
  const palette = meta.colors ?? ['bg-[#ffeb99]'];
  const paletteIndex = Math.abs(Number(material.id ?? 0)) % palette.length;
  const sourceAccent = material.source === 'ai' ? (palette[(paletteIndex + 1) % palette.length] ?? palette[paletteIndex]) : palette[paletteIndex];

  return {
    ...material,
    displayType: meta.label,
    emoji: meta.emoji,
    color: sourceAccent,
    itemLabel: meta.itemLabel,
    count: material.item_count ?? 0,
    progress: material.progress ?? 0,
  };
}

function emptyDraft() {
  return {
    id: null,
    title: '',
    type: 'flashcards',
    progress: 0,
    reviewer_content: '',
    flashcards: [{ front: '', back: '' }],
    quiz_questions: [{ question: '', options: ['', '', '', ''], correct_index: 0 }],
    source: 'manual',
  };
}

function shuffleArray(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }

  return copy;
}

function renderReviewerInlineText(text) {
  const chunks = String(text ?? '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);

  return chunks.map((chunk, index) => {
    if (/^\*\*[^*]+\*\*$/.test(chunk)) {
      return <strong key={`reviewer-strong-${index}`}>{chunk.slice(2, -2)}</strong>;
    }

    if (/^\*[^*]+\*$/.test(chunk)) {
      return <em key={`reviewer-em-${index}`}>{chunk.slice(1, -1)}</em>;
    }

    return <React.Fragment key={`reviewer-text-${index}`}>{chunk}</React.Fragment>;
  });
}

function BrutalCard({ children, className = '', bgColor = 'bg-white' }) {
  return (
    <div className={`border-4 border-black rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] ${bgColor} ${className}`}>
      {children}
    </div>
  );
}

function BrutalButton({ children, onClick, className = '', bgColor = 'bg-yellow-400', type = 'button', disabled }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`flex justify-center items-center border-4 border-black rounded-xl font-bold px-6 py-3 transition-all duration-150 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-[2px] active:translate-y-[1px] active:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ${bgColor} ${className}`}
    >
      {children}
    </button>
  );
}

function BrutalInput({ icon: Icon, type = 'text', placeholder, value, onChange, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      {Icon && (
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <Icon className="h-5 w-5 text-gray-700" />
        </div>
      )}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full ${Icon ? 'pl-12' : 'pl-4'} pr-4 py-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]`}
      />
    </div>
  );
}

function BrutalSelect({ value, onChange, options }) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div className="relative w-full">
      <div
        onClick={() => setIsOpen((current) => !current)}
        className="w-full px-4 py-3 border-4 border-black rounded-xl font-bold bg-white focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer flex justify-between items-center"
      >
        <span>{selectedOption ? selectedOption.label : 'Select...'}</span>
        <ChevronDown className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
      </div>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
          <div className="absolute top-full left-0 w-full mt-2 bg-white border-4 border-black rounded-xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] z-50 overflow-hidden flex flex-col">
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`text-left px-4 py-3 font-bold cursor-pointer hover:bg-pink-300 border-b-4 border-black last:border-b-0 transition-colors ${value === opt.value ? 'bg-yellow-300' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function AppLogo({ className = 'w-10 h-10 flex-none shrink-0', iconSize = 'w-6 h-6', smallIconSize = 'w-3.5 h-3.5' }) {
  return (
    <div className={`relative ${className} bg-yellow-400 border-4 border-black rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center overflow-hidden`}>
      <Medal className={`${iconSize} text-black absolute -mt-1`} strokeWidth={2.5} />
      <Brain className={`${smallIconSize} text-pink-600 absolute mt-2`} strokeWidth={3} />
    </div>
  );
}

function EmptyState({ title, body, actionLabel, onAction, icon = Sparkles }) {
  const Icon = icon;

  return (
    <BrutalCard className="p-8 text-center" bgColor="bg-white">
      <div className="mx-auto mb-4 w-16 h-16 rounded-full border-4 border-black bg-yellow-300 flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        <Icon className="w-8 h-8 text-black" />
      </div>
      <h3 className="text-2xl font-black mb-2">{title}</h3>
      <p className="font-medium text-gray-700 max-w-xl mx-auto mb-6">{body}</p>
      {onAction && <BrutalButton onClick={onAction}>{actionLabel}</BrutalButton>}
    </BrutalCard>
  );
}

function StatusBanner({ tone = 'pink', message }) {
  const styles = {
    pink: 'bg-pink-200',
    yellow: 'bg-yellow-200',
    red: 'bg-red-200',
  };

  return (
    <BrutalCard className="p-4 mb-6" bgColor={styles[tone] ?? styles.pink}>
      <p className="font-bold">{message}</p>
    </BrutalCard>
  );
}

function MaterialCard({ material, onEdit, onStudy, onDelete, onShare, isDeleting = false, canDelete = true }) {
  const isViewOnly = material.can_edit === false;

  return (
    <BrutalCard className="p-6 flex flex-col h-full hover:-translate-y-2 transition-transform duration-300" bgColor={material.color}>
      <div className="flex justify-between items-start mb-6 gap-3">
        <div className="bg-white w-14 h-14 border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center text-3xl">
          {material.emoji}
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="bg-white border-2 border-black rounded-md px-2 py-1 text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            {material.displayType}
          </div>
          <div className={`px-2 py-1 rounded-md border-2 border-black text-[10px] font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${material.source === 'ai' ? 'bg-pink-100' : 'bg-white/80'}`}>
            {material.source === 'ai' ? 'AI Made' : 'Manual'}
          </div>
          {isViewOnly && (
            <div className="px-2 py-1 rounded-md border-2 border-black text-[10px] font-black uppercase tracking-wider bg-blue-100 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              Shared View
            </div>
          )}
        </div>
      </div>

      <h3 className="text-xl font-black mb-2 leading-tight">{material.title}</h3>
      <p className="font-bold text-gray-800 text-sm mb-6 bg-white/70 inline-block px-2 py-1 border-2 border-black rounded-md self-start">
        {material.count} {material.itemLabel}
      </p>

      <div className="mt-auto">
        {material.type !== 'reviewer' && (
          <>
        <div className="flex justify-between items-end mb-2">
          <span className="text-sm font-bold">Progress</span>
          <span className="text-sm font-black">{material.progress}%</span>
        </div>
        <div className="w-full bg-white border-4 border-black rounded-full h-5 mb-6 overflow-hidden shadow-[inset_0px_2px_4px_rgba(0,0,0,0.1)]">
          <div className="bg-green-400 h-full border-r-4 border-black transition-all duration-1000" style={{ width: `${material.progress}%` }}></div>
        </div>
          </>
        )}

        <div className="grid grid-cols-2 gap-3 mb-3">
          {isViewOnly ? (
            <BrutalButton disabled bgColor="bg-gray-100" className="py-2 px-0 text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              View Only
            </BrutalButton>
          ) : (
            <BrutalButton onClick={() => onEdit(material)} bgColor="bg-white" className="py-2 px-0 text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              Edit
            </BrutalButton>
          )}
          <BrutalButton onClick={() => onStudy(material)} bgColor="bg-black" className="py-2 px-0 text-sm text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            {isViewOnly ? 'Open Shared' : 'Study'}
          </BrutalButton>
        </div>

        {!isViewOnly && !material.is_public ? (
          <BrutalButton onClick={() => onShare(material, 'public')} bgColor="bg-blue-300" className="w-full py-2 gap-2 text-sm mb-3">
            <Link2 className="w-4 h-4" /> Make Public
          </BrutalButton>
        ) : !isViewOnly ? (
          <div className="grid grid-cols-2 gap-3 mb-3">
            <BrutalButton onClick={() => onShare(material, 'copy')} bgColor="bg-blue-300" className="py-2 px-0 gap-2 text-sm">
              <Copy className="w-4 h-4" /> Copy Link
            </BrutalButton>
            <BrutalButton onClick={() => onShare(material, 'private')} bgColor="bg-gray-200" className="py-2 px-0 gap-2 text-sm">
              Make Private
            </BrutalButton>
          </div>
        ) : null}

        {canDelete && !isViewOnly && (
          <BrutalButton
            onClick={() => onDelete(material)}
            disabled={isDeleting}
            bgColor="bg-red-400"
            className="w-full py-2 gap-2 text-sm text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Delete
          </BrutalButton>
        )}
      </div>
    </BrutalCard>
  );
}

function DashboardHomeView({ user, materials, recentMaterials, isLoading, onCreateManual, onGenerate, onOpenLibrary, onEditMaterial, onStudyMaterial, onShareMaterial }) {
  const stats = useMemo(() => {
    const completed = materials.filter((material) => material.progress >= 100).length;

    return {
      completed,
    };
  }, [materials]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-black text-black drop-shadow-sm mb-2">
            Welcome back, <span className="text-pink-600">{user.name || 'Scholar'}!</span>
          </h1>
          <p className="text-xl font-medium text-gray-700">Build, revise, and study your own materials without leaving the dashboard.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-12">
        <BrutalCard bgColor="bg-yellow-300" className="p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform">
          <div className="bg-white p-3 border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Library className="w-8 h-8 text-black" />
          </div>
          <div>
            <p className="font-bold text-gray-800 text-sm md:text-base uppercase tracking-wide">Study Sets</p>
            <h3 className="text-3xl md:text-4xl font-black">{materials.length}</h3>
          </div>
        </BrutalCard>

        <BrutalCard bgColor="bg-teal-300" className="p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform">
          <div className="bg-white p-3 border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Trophy className="w-8 h-8 text-yellow-500" />
          </div>
          <div>
            <p className="font-bold text-gray-800 text-sm md:text-base uppercase tracking-wide">100% Completed</p>
            <h3 className="text-3xl md:text-4xl font-black">{stats.completed}</h3>
          </div>
        </BrutalCard>

        <BrutalCard bgColor="bg-pink-300" className="p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform">
          <div className="bg-white p-3 border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Bot className="w-8 h-8 text-pink-600" />
          </div>
          <div>
            <p className="font-bold text-gray-800 text-sm md:text-base uppercase tracking-wide">Prompt Tokens</p>
            <h3 className="text-3xl md:text-4xl font-black">{user.prompt_tokens ?? 0}</h3>
          </div>
        </BrutalCard>

        <BrutalCard bgColor="bg-blue-200" className="p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform">
          <div className="bg-white p-3 border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <FileText className="w-8 h-8 text-blue-600" />
          </div>
          <div>
            <p className="font-bold text-gray-800 text-sm md:text-base uppercase tracking-wide">Upload Tokens</p>
            <h3 className="text-3xl md:text-4xl font-black">{user.upload_tokens ?? 0}</h3>
          </div>
        </BrutalCard>
      </div>

      <h2 className="text-2xl md:text-3xl font-black mb-6 flex items-center gap-3">
        <Sparkles className="text-yellow-500 w-8 h-8" /> Quick Actions
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-16">
        <BrutalButton onClick={onCreateManual} bgColor="bg-teal-400" className="flex flex-col py-8 gap-3 items-center group">
          <div className="bg-white p-4 border-4 border-black rounded-full group-hover:scale-110 transition-transform shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Edit3 className="w-8 h-8" />
          </div>
          <span className="text-xl font-black mt-2">Create Manually</span>
          <span className="text-sm font-bold text-gray-800">Build your own decks, quizzes, and reviewers</span>
        </BrutalButton>

        <BrutalButton onClick={onGenerate} bgColor="bg-pink-400" className="flex flex-col py-8 gap-3 items-center group">
          <div className="bg-white p-4 border-4 border-black rounded-full group-hover:scale-110 transition-transform shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <Wand2 className="w-8 h-8" />
          </div>
          <span className="text-xl font-black mt-2">AI Generate Material</span>
          <span className="text-sm font-bold text-gray-800">Use OpenRouter to draft study-ready content</span>
        </BrutalButton>
      </div>

      <div className="flex justify-between items-end mb-6 gap-4">
        <h2 className="text-2xl md:text-3xl font-black flex items-center gap-3">
          <RefreshCw className="text-blue-500 w-8 h-8" /> Recently Used Study Material
        </h2>
        <button onClick={onOpenLibrary} className="font-bold text-gray-600 hover:text-black hover:underline decoration-4 underline-offset-4 mb-1">View Library</button>
      </div>

      {isLoading ? (
        <EmptyState title="Loading your recent activity" body="Pulling your latest study sessions, including shared materials you opened." icon={RefreshCw} />
      ) : recentMaterials.length === 0 ? (
        <EmptyState title="No recently used materials yet" body="Open your own decks or shared study links and they will appear here for quick access." actionLabel="Browse Library" onAction={onOpenLibrary} icon={Flame} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {recentMaterials.slice(0, 4).map((material) => (
            <MaterialCard key={`recent-${material.id}`} material={material} onEdit={onEditMaterial} onStudy={onStudyMaterial} onDelete={() => {}} onShare={onShareMaterial} canDelete={false} />
          ))}
        </div>
      )}

    </div>
  );
}

function LibraryView({ materials, isLoading, error, deletingId, onRefresh, onCreateNew, onEditMaterial, onDeleteMaterial, onStudyMaterial, onShareMaterial }) {
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');

  const filteredMaterials = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return materials.filter((material) => {
      const matchesFilter = filter === 'All' || material.displayType === filter;
      const matchesQuery = normalizedQuery === '' || material.title.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, materials, query]);

  const filters = ['All', 'Flashcards', 'Quiz', 'Reviewer'];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6">
        <h1 className="text-4xl md:text-5xl font-black text-black drop-shadow-sm flex items-center gap-4">
          <div className="bg-yellow-400 p-3 border-4 border-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <LayoutGrid className="w-8 h-8" />
          </div>
          My Library
        </h1>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <BrutalInput icon={Search} placeholder="Search library..." value={query} onChange={(event) => setQuery(event.target.value)} className="w-full md:w-80" />
          <BrutalButton onClick={onRefresh} bgColor="bg-white" className="gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </BrutalButton>
        </div>
      </div>

      {error && <StatusBanner tone="red" message={error} />}

      <div className="flex overflow-x-auto pb-4 gap-3 no-scrollbar mb-8">
        {filters.map((entry) => (
          <button
            key={entry}
            onClick={() => setFilter(entry)}
            className={`whitespace-nowrap px-6 py-2 border-4 border-black rounded-full font-black text-sm md:text-base transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-[2px] active:translate-x-[2px] active:shadow-none ${filter === entry ? 'bg-pink-400 text-black' : 'bg-white text-gray-600'}`}
          >
            {entry}
          </button>
        ))}
      </div>

      {isLoading ? (
        <EmptyState title="Loading materials" body="Fetching your latest flashcards, quizzes, and reviewers." icon={Loader2} />
      ) : filteredMaterials.length === 0 ? (
        <EmptyState title="Nothing matches yet" body="Try another filter, clear the search, or create a new material." actionLabel="Create New" onAction={onCreateNew} icon={Plus} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {filteredMaterials.map((material) => (
            <MaterialCard
              key={material.id}
              material={material}
              onEdit={onEditMaterial}
              onStudy={onStudyMaterial}
              onDelete={onDeleteMaterial}
              onShare={onShareMaterial}
              isDeleting={deletingId === material.id}
            />
          ))}

          <button onClick={onCreateNew} className="border-4 border-dashed border-gray-400 rounded-2xl flex flex-col items-center justify-center p-6 min-h-[250px] hover:border-black hover:bg-gray-50 transition-colors group">
            <div className="bg-gray-200 p-4 border-4 border-transparent group-hover:border-black rounded-full group-hover:bg-yellow-400 transition-all mb-4">
              <Plus className="w-8 h-8 text-gray-500 group-hover:text-black" />
            </div>
            <span className="font-black text-xl text-gray-500 group-hover:text-black">Create New</span>
          </button>
        </div>
      )}
    </div>
  );
}

function AIGenerateView({ isGenerating, onGenerate, onBack, user }) {
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [type, setType] = useState('flashcards');
  const [difficulty, setDifficulty] = useState('medium');
  const [itemCount, setItemCount] = useState(10);
  const [sourceFile, setSourceFile] = useState(null);
  const [error, setError] = useState('');

  const handleSourceFileChange = (event) => {
    const file = event.target.files?.[0] ?? null;

    if (file && file.size > MAX_UPLOAD_BYTES) {
      setError('File is too large. Maximum allowed size is 15MB.');
      event.target.value = '';
      return;
    }

    setSourceFile(file);
    if (file) {
      // File mode is upload-only: clear prompt so only upload token is used.
      setPrompt('');
    }
  };

  const handleGenerate = async () => {
    setError('');

    try {
      const payload = {
        title,
        type,
        difficulty,
        source_file: sourceFile,
      };

      if (!sourceFile) {
        payload.prompt = prompt;
      }

      if (type !== 'reviewer') {
        payload.item_count = itemCount;
      }

      await onGenerate(payload);
      setTitle('');
      setPrompt('');
      setType('flashcards');
      setDifficulty('medium');
      setItemCount(10);
      setSourceFile(null);
    } catch (requestError) {
      setError(requestError.message || 'AI generation failed.');
    }
  };

  const needsPromptToken = !sourceFile && prompt.trim().length > 0;
  const needsUploadToken = Boolean(sourceFile);
  const hasPromptInput = prompt.trim().length > 0;
  const hasPromptTokens = (user?.prompt_tokens ?? 0) > 0;
  const hasUploadTokens = (user?.upload_tokens ?? 0) > 0;
  const tokenBlocked = (needsPromptToken && !hasPromptTokens) || (needsUploadToken && !hasUploadTokens);

  return (
    <div className="animate-in fade-in zoom-in-95 duration-500 max-w-3xl mx-auto">
      <BrutalCard bgColor="bg-[#e6ccff]" className="p-6 md:p-10 relative overflow-hidden">
        <div className="absolute -right-20 -top-20 opacity-20 rotate-12 pointer-events-none">
          <Bot className="w-64 h-64 text-black" />
        </div>

        <div className="flex items-center justify-between gap-4 mb-4 relative z-10">
          <h1 className="text-4xl font-black flex items-center gap-3">
            <Wand2 className="text-pink-600" /> AI Magic Generator
          </h1>
          <BrutalButton onClick={onBack} bgColor="bg-white" className="gap-2 px-4 py-2 text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </BrutalButton>
        </div>

        <p className="text-lg font-bold text-gray-800 mb-8 relative z-10">
          OpenRouter now creates real study material and saves it directly into your library.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8 relative z-10">
          <BrutalCard bgColor="bg-white" className="p-4">
            <p className="text-xs font-black uppercase tracking-wider text-gray-600 mb-1">Text Prompt Tokens</p>
            <p className="text-3xl font-black">{user?.prompt_tokens ?? 0}</p>
            <p className="text-sm font-bold text-gray-600 mt-1">1 token per text-based generation</p>
          </BrutalCard>
          <BrutalCard bgColor="bg-white" className="p-4">
            <p className="text-xs font-black uppercase tracking-wider text-gray-600 mb-1">File Upload Tokens</p>
            <p className="text-3xl font-black">{user?.upload_tokens ?? 0}</p>
            <p className="text-sm font-bold text-gray-600 mt-1">1 token per uploaded source file</p>
          </BrutalCard>
        </div>

        {error && <StatusBanner tone="red" message={error} />}
        {tokenBlocked && <StatusBanner tone="yellow" message="You do not have enough tokens for this generation request." />}

        <div className="space-y-6 relative z-10">
          <div>
            <label className="font-black text-lg mb-2 block">1. Optional title override</label>
            <BrutalInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Leave blank to let AI title it" />
          </div>

          <div>
            <label className="font-black text-lg mb-2 block">2. What do you want to create?</label>
            <BrutalSelect value={type} onChange={setType} options={MATERIAL_OPTIONS} />
          </div>

          <div className={`grid grid-cols-1 ${type === 'reviewer' ? 'md:grid-cols-1' : 'md:grid-cols-2'} gap-4`}>
            <div>
              <label className="font-black text-sm mb-2 block">3. Difficulty</label>
              <BrutalSelect
                value={difficulty}
                onChange={setDifficulty}
                options={[
                  { value: 'easy', label: 'Easy' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'hard', label: 'Hard' },
                ]}
              />
            </div>
            {type !== 'reviewer' && (
              <div>
                <label className="font-black text-sm mb-2 block">4. Item Count</label>
                <BrutalInput
                  type="number"
                  value={itemCount}
                  onChange={(event) => setItemCount(Math.max(3, Math.min(30, Number(event.target.value) || 3)))}
                  placeholder="10"
                />
              </div>
            )}
          </div>

          {!sourceFile && (
            <div>
              <label className="font-black text-lg mb-2 block">6. Enter your topic or paste notes</label>
              <textarea
                rows="7"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                maxLength={1000}
                placeholder="Example: Build a beginner biology flashcard set covering cell organelles, their functions, and simple analogies."
                className="w-full p-4 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] resize-none bg-white"
              ></textarea>
            </div>
          )}

          {!hasPromptInput && (
          <div>
            <label className="font-black text-lg mb-2 block">7. Upload source file (optional)</label>
            <label className="w-full block cursor-pointer">
              <div className="w-full border-4 border-black rounded-xl bg-white p-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg border-2 border-black bg-yellow-200 flex items-center justify-center">
                    {sourceFile && String(sourceFile.type || '').startsWith('image/')
                      ? <ImagePlus className="w-5 h-5" />
                      : <FileText className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="font-black text-sm">PDF, DOC, DOCX, or image</p>
                    <p className="text-xs font-medium text-gray-600 truncate max-w-[220px]">{sourceFile ? sourceFile.name : 'Tap to upload source material'}</p>
                  </div>
                </div>
                {sourceFile && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      setSourceFile(null);
                    }}
                    className="px-3 py-1.5 border-2 border-black rounded-lg font-black text-xs bg-pink-200 hover:bg-pink-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="file"
                accept=".pdf,.doc,.docx,image/*"
                className="hidden"
                onChange={handleSourceFileChange}
              />
            </label>
            {sourceFile && <p className="mt-2 text-xs font-bold text-gray-700">File mode enabled. Text prompt is hidden and only upload token will be used.</p>}
          </div>
          )}

          <BrutalButton onClick={handleGenerate} disabled={(!prompt.trim() && !sourceFile) || isGenerating || tokenBlocked} bgColor="bg-pink-400" className="w-full text-xl py-4 flex items-center justify-center gap-3 mt-4">
            {isGenerating ? (
              <><Loader2 className="animate-spin w-6 h-6" /> Generating And Saving...</>
            ) : (
              <><Bot className="w-6 h-6" /> Generate {getMaterialMeta(type).label}</>
            )}
          </BrutalButton>
        </div>
      </BrutalCard>
    </div>
  );
}

function CreateManualView({ material, isSaving, deletingId, onSave, onDelete, onCancel }) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState('flashcards');
  const [flashcards, setFlashcards] = useState([{ front: '', back: '' }]);
  const [quizzes, setQuizzes] = useState([{ question: '', options: ['', '', '', ''], correct_index: 0 }]);
  const [reviewerContent, setReviewerContent] = useState('');
  const [error, setError] = useState('');
  const reviewerTextareaRef = useRef(null);

  useEffect(() => {
    const next = material ?? emptyDraft();

    setTitle(next.title ?? '');
    setType(next.type ?? 'flashcards');
    setFlashcards(next.flashcards?.length ? next.flashcards.map((item) => ({ front: item.front, back: item.back })) : [{ front: '', back: '' }]);
    setQuizzes(next.quiz_questions?.length ? next.quiz_questions.map((item) => ({ question: item.question, options: [...item.options], correct_index: item.correct_index })) : [{ question: '', options: ['', '', '', ''], correct_index: 0 }]);
    setReviewerContent(next.reviewer_content ?? '');
    setError('');
  }, [material]);

  const addFlashcard = () => setFlashcards((current) => [...current, { front: '', back: '' }]);
  const removeFlashcard = (index) => setFlashcards((current) => current.filter((_, itemIndex) => itemIndex !== index));
  const updateFlashcard = (index, field, value) => {
    setFlashcards((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)));
  };

  const addQuiz = () => setQuizzes((current) => [...current, { question: '', options: ['', '', '', ''], correct_index: 0 }]);
  const removeQuiz = (index) => setQuizzes((current) => current.filter((_, itemIndex) => itemIndex !== index));
  const updateQuizQuestion = (index, value) => {
    setQuizzes((current) => current.map((quiz, quizIndex) => (quizIndex === index ? { ...quiz, question: value } : quiz)));
  };
  const updateQuizOption = (questionIndex, optionIndex, value) => {
    setQuizzes((current) => current.map((quiz, quizIndex) => {
      if (quizIndex !== questionIndex) return quiz;
      const nextOptions = quiz.options.map((option, currentIndex) => (currentIndex === optionIndex ? value : option));
      return { ...quiz, options: nextOptions };
    }));
  };
  const setQuizCorrect = (questionIndex, optionIndex) => {
    setQuizzes((current) => current.map((quiz, quizIndex) => (quizIndex === questionIndex ? { ...quiz, correct_index: optionIndex } : quiz)));
  };

  const applyReviewerFormat = (marker) => {
    const textarea = reviewerTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = reviewerContent.slice(start, end);
    const wrappedText = `${marker}${selectedText}${marker}`;
    const nextValue = `${reviewerContent.slice(0, start)}${wrappedText}${reviewerContent.slice(end)}`;

    setReviewerContent(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      if (selectedText.length > 0) {
        textarea.selectionStart = start + marker.length;
        textarea.selectionEnd = start + marker.length + selectedText.length;
      } else {
        textarea.selectionStart = start + marker.length;
        textarea.selectionEnd = start + marker.length;
      }
    });
  };

  const handleSave = async () => {
    setError('');

    const payload = {
      title,
      type,
      progress: material?.progress ?? 0,
      reviewer_content: reviewerContent,
      flashcards: flashcards.filter((item) => item.front.trim() || item.back.trim()),
      quiz_questions: quizzes.filter((item) => item.question.trim() || item.options.some((option) => option.trim())),
    };

    try {
      await onSave(payload);
    } catch (requestError) {
      setError(requestError.message || 'Failed to save material.');
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <h1 className="text-4xl font-black flex items-center gap-3">
          <div className="bg-yellow-400 p-2 border-4 border-black rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Edit3 className="w-8 h-8" />
          </div>
          {material?.id ? 'Edit Material' : 'Create Material'}
        </h1>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <BrutalButton onClick={onCancel} bgColor="bg-white" className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Back
          </BrutalButton>
          {material?.id && (
            <BrutalButton onClick={() => onDelete(material)} disabled={deletingId === material.id} bgColor="bg-red-400" className="gap-2">
              {deletingId === material.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              Delete
            </BrutalButton>
          )}
          <BrutalButton onClick={handleSave} disabled={isSaving} bgColor="bg-teal-400" className="gap-2">
            {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />} Save Material
          </BrutalButton>
        </div>
      </div>

      {error && <StatusBanner tone="red" message={error} />}

      <BrutalCard className="p-6 md:p-8 mb-8" bgColor="bg-white">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="font-black mb-2 block">Material Title</label>
            <BrutalInput placeholder="e.g. Advanced Biology Chapter 1" value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div>
            <label className="font-black mb-2 block">Material Type</label>
            <BrutalSelect value={type} onChange={setType} options={MATERIAL_OPTIONS} />
          </div>
        </div>
      </BrutalCard>

      {type === 'flashcards' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <h2 className="text-2xl font-black">Flashcard Cards</h2>
          {flashcards.map((item, index) => (
            <BrutalCard key={`flashcard-${index}`} className="p-4 md:p-6 relative group" bgColor="bg-gray-50">
              <div className="absolute -top-3 -left-3 bg-black text-white font-black w-8 h-8 rounded-full flex items-center justify-center border-2 border-white shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)] z-10">
                {index + 1}
              </div>
              <button
                onClick={() => removeFlashcard(index)}
                className="absolute top-4 right-4 text-gray-400 hover:text-red-500 transition-colors bg-white border-2 border-transparent hover:border-red-500 rounded-md p-1"
                disabled={flashcards.length === 1}
              >
                <Trash2 className="w-5 h-5" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
                <div>
                  <label className="font-bold text-sm mb-1 block text-gray-600">Front (Term)</label>
                  <textarea rows="2" value={item.front} onChange={(event) => updateFlashcard(index, 'front', event.target.value)} className="w-full p-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] resize-none"></textarea>
                </div>
                <div>
                  <label className="font-bold text-sm mb-1 block text-gray-600">Back (Definition)</label>
                  <textarea rows="2" value={item.back} onChange={(event) => updateFlashcard(index, 'back', event.target.value)} className="w-full p-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] resize-none"></textarea>
                </div>
              </div>
            </BrutalCard>
          ))}

          <BrutalButton onClick={addFlashcard} bgColor="bg-yellow-300" className="w-full py-4 flex items-center justify-center gap-2 text-gray-800 hover:text-black">
            <Plus className="w-5 h-5" /> Add Another Card
          </BrutalButton>
        </div>
      )}

      {type === 'quiz' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <h2 className="text-2xl font-black flex items-center gap-2">Questions <span className="text-sm font-bold text-gray-500 bg-gray-200 px-2 py-1 rounded-md border-2 border-black hidden sm:inline-block">Select the correct answer using circles</span></h2>
          {quizzes.map((quiz, questionIndex) => (
            <BrutalCard key={`quiz-${questionIndex}`} className="p-4 md:p-6 relative group" bgColor="bg-gray-50">
              <div className="absolute -top-3 -left-3 bg-black text-white font-black w-8 h-8 rounded-full flex items-center justify-center border-2 border-white shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)] z-10">
                {questionIndex + 1}
              </div>
              <button
                onClick={() => removeQuiz(questionIndex)}
                className="absolute top-4 right-4 text-gray-400 hover:text-red-500 transition-colors bg-white border-2 border-transparent hover:border-red-500 rounded-md p-1"
                disabled={quizzes.length === 1}
              >
                <Trash2 className="w-5 h-5" />
              </button>

              <div className="mt-2 space-y-4">
                <div>
                  <label className="font-bold text-sm mb-1 block text-gray-600">Question</label>
                  <textarea rows="2" value={quiz.question} onChange={(event) => updateQuizQuestion(questionIndex, event.target.value)} placeholder="Type your question here..." className="w-full p-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] resize-none"></textarea>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {quiz.options.map((option, optionIndex) => (
                    <div key={`option-${questionIndex}-${optionIndex}`} className="flex items-center gap-3">
                      <button
                        onClick={() => setQuizCorrect(questionIndex, optionIndex)}
                        className={`w-8 h-8 rounded-full border-4 border-black flex-shrink-0 flex items-center justify-center transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-gray-200 ${quiz.correct_index === optionIndex ? 'bg-green-400' : 'bg-white'}`}
                      >
                        {quiz.correct_index === optionIndex && <Check className="w-5 h-5 text-black" strokeWidth={4} />}
                      </button>
                      <input
                        type="text"
                        value={option}
                        onChange={(event) => updateQuizOption(questionIndex, optionIndex, event.target.value)}
                        placeholder={`Option ${optionIndex + 1}`}
                        className={`w-full p-3 border-4 border-black rounded-xl font-medium focus:outline-none transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${quiz.correct_index === optionIndex ? 'bg-green-100 focus:ring-4 focus:ring-green-400' : 'focus:ring-4 focus:ring-pink-300'}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </BrutalCard>
          ))}

          <BrutalButton onClick={addQuiz} bgColor="bg-yellow-300" className="w-full py-4 flex items-center justify-center gap-2 text-gray-800 hover:text-black">
            <Plus className="w-5 h-5" /> Add Another Question
          </BrutalButton>
        </div>
      )}

      {type === 'reviewer' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <h2 className="text-2xl font-black flex items-center justify-between">
            Document Editor
            <span className="text-sm font-bold text-gray-500 bg-gray-200 px-3 py-1 rounded-md border-2 border-black hidden sm:inline-block">Database-backed reviewer</span>
          </h2>
          <BrutalCard className="p-2 md:p-4" bgColor="bg-gray-50">
            <div className="bg-white border-b-4 border-black p-2 flex items-center gap-2 mb-4 rounded-t-lg">
              <button type="button" onClick={() => applyReviewerFormat('**')} className="font-black px-3 py-1 bg-gray-200 hover:bg-yellow-200 border-2 border-black rounded">B</button>
              <button type="button" onClick={() => applyReviewerFormat('*')} className="font-black italic px-3 py-1 bg-gray-200 hover:bg-yellow-200 border-2 border-black rounded">I</button>
              <span className="text-xs font-bold text-gray-600 ml-2">Select text then tap B or I</span>
            </div>
            <textarea ref={reviewerTextareaRef} value={reviewerContent} onChange={(event) => setReviewerContent(event.target.value)} maxLength={50000} placeholder="Start typing your comprehensive reviewer notes here..." className="w-full min-h-[400px] p-6 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[inset_0px_4px_10px_rgba(0,0,0,0.05)] resize-y leading-relaxed text-lg overflow-x-hidden"></textarea>

            <div className="mt-5">
              <p className="font-black text-sm uppercase tracking-wider mb-3">Live Preview</p>
              <div className="w-full min-h-[400px] max-h-[70vh] p-6 border-4 border-black rounded-xl font-medium bg-white shadow-[inset_0px_4px_10px_rgba(0,0,0,0.05)] overflow-y-auto overflow-x-hidden leading-relaxed text-lg">
                {(reviewerContent || '').trim().length === 0 ? (
                  <p className="font-medium text-gray-500">Add some text above to preview bold and italic formatting.</p>
                ) : (
                  <p className="whitespace-pre-wrap break-words">{renderReviewerInlineText(reviewerContent)}</p>
                )}
              </div>
            </div>
          </BrutalCard>
        </div>
      )}
    </div>
  );
}

function StudyMaterialView({ material, onBack, onEdit, onProgress }) {
  const [flashcardDeck, setFlashcardDeck] = useState([]);
  const [currentFlashcardIndex, setCurrentFlashcardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [knownFlashcards, setKnownFlashcards] = useState({});
  const [flashcardsFinished, setFlashcardsFinished] = useState(false);
  const [quizDeck, setQuizDeck] = useState([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [currentSelection, setCurrentSelection] = useState(null);
  const [quizResults, setQuizResults] = useState([]);
  const [quizFinished, setQuizFinished] = useState(false);
  const [reportedProgress, setReportedProgress] = useState(null);

  useEffect(() => {
    setCurrentFlashcardIndex(0);
    setShowAnswer(false);
    setKnownFlashcards({});
    setFlashcardsFinished(false);
    setQuizStarted(false);
    setCurrentQuizIndex(0);
    setCurrentSelection(null);
    setQuizResults([]);
    setQuizFinished(false);
    setReportedProgress(null);

    if (material?.type === 'flashcards') {
      setFlashcardDeck(shuffleArray(material.flashcards ?? []));
    } else {
      setFlashcardDeck([]);
    }

    if (material?.type === 'quiz') {
      const shuffledQuestions = shuffleArray(material.quiz_questions ?? []).map((question) => {
        const optionObjects = (question.options ?? []).map((option, index) => ({
          label: option,
          originalIndex: index,
        }));

        const shuffledOptions = shuffleArray(optionObjects);
        const shuffledCorrectIndex = shuffledOptions.findIndex((option) => option.originalIndex === question.correct_index);

        return {
          ...question,
          options: shuffledOptions.map((option) => option.label),
          shuffled_correct_index: shuffledCorrectIndex,
        };
      });

      setQuizDeck(shuffledQuestions);
    } else {
      setQuizDeck([]);
    }
  }, [material?.id]);

  if (!material) {
    return <EmptyState title="Nothing selected" body="Choose a material from the library to study it here." actionLabel="Back To Library" onAction={onBack} icon={Library} />;
  }

  const meta = getMaterialMeta(material.type);
  const decoratedMaterial = decorateMaterial(material);
  const currentFlashcard = flashcardDeck[currentFlashcardIndex];
  const reviewerContentText = typeof material.reviewer_content === 'string'
    ? material.reviewer_content
    : (material.reviewer_content == null ? '' : String(material.reviewer_content));
  const flashcards = flashcardDeck;
  const knownCount = Object.values(knownFlashcards).filter(Boolean).length;
  const confidenceRate = flashcards.length ? Math.round((knownCount / flashcards.length) * 100) : 0;
  const currentQuizQuestion = quizDeck[currentQuizIndex];
  const correctCount = quizResults.filter((result) => result.isCorrect).length;

  useEffect(() => {
    if (!onProgress || !material || material.type !== 'flashcards') return;
    if (!flashcardsFinished || flashcards.length === 0) return;

    const computedProgress = Math.max(0, Math.min(100, Math.round((knownCount / flashcards.length) * 100)));

    if (reportedProgress !== computedProgress) {
      setReportedProgress(computedProgress);
      onProgress(material.id, computedProgress);
    }
  }, [flashcardsFinished, flashcards.length, knownCount, material, onProgress, reportedProgress]);

  useEffect(() => {
    if (!onProgress || !material || material.type !== 'quiz') return;
    if (!quizFinished || quizDeck.length === 0) return;

    const computedProgress = Math.max(0, Math.min(100, Math.round((correctCount / quizDeck.length) * 100)));

    if (reportedProgress !== computedProgress) {
      setReportedProgress(computedProgress);
      onProgress(material.id, computedProgress);
    }
  }, [correctCount, material, onProgress, quizDeck.length, quizFinished, reportedProgress]);

  const moveToNextFlashcard = () => {
    setShowAnswer(false);
    setCurrentFlashcardIndex((index) => {
      const nextIndex = index + 1;
      const isLast = index >= Math.max(flashcards.length - 1, 0);

      if (isLast) {
        setFlashcardsFinished(true);
        return index;
      }

      return nextIndex;
    });
  };

  const markFlashcardConfidence = (knowsIt) => {
    const card = flashcards[currentFlashcardIndex];
    const key = String(card?.id ?? `card-${currentFlashcardIndex}`);

    setKnownFlashcards((current) => ({
      ...current,
      [key]: knowsIt,
    }));

    moveToNextFlashcard();
  };

  const submitCurrentQuizAnswer = () => {
    if (currentSelection == null || !currentQuizQuestion) return;

    const isCorrect = currentSelection === currentQuizQuestion.shuffled_correct_index;
    const answered = {
      question: currentQuizQuestion.question,
      selectedIndex: currentSelection,
      correctIndex: currentQuizQuestion.shuffled_correct_index,
      options: currentQuizQuestion.options,
      isCorrect,
    };

    setQuizResults((current) => [...current, answered]);

    const isLastQuestion = currentQuizIndex >= quizDeck.length - 1;
    if (isLastQuestion) {
      setQuizFinished(true);
      return;
    }

    setCurrentQuizIndex((index) => index + 1);
    setCurrentSelection(null);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-5xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className={`w-14 h-14 rounded-xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center text-3xl ${decoratedMaterial.color}`}>
              {meta.emoji}
            </div>
            <div>
              <h1 className="text-4xl font-black leading-tight">{material.title}</h1>
              <p className="font-bold text-gray-600 uppercase tracking-wide text-sm">{meta.label} • {decoratedMaterial.count} {decoratedMaterial.itemLabel} • {material.source === 'ai' ? 'AI made' : 'Manual'}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <BrutalButton onClick={onBack} bgColor="bg-white" className="gap-2">
            <ArrowLeft className="w-4 h-4" /> Back To Library
          </BrutalButton>
          <BrutalButton onClick={() => onEdit(material)} bgColor="bg-teal-400" className="gap-2">
            <Edit3 className="w-4 h-4" /> Edit Material
          </BrutalButton>
        </div>
      </div>

      {material.type === 'flashcards' && (
        <div className="space-y-6">
          {!flashcardsFinished && (
          <BrutalCard bgColor={showAnswer ? 'bg-pink-300' : 'bg-yellow-300'} className="p-8 min-h-[400px] flex flex-col justify-between">
            <div className="flex justify-between items-center gap-3">
              <span className="font-black uppercase tracking-wider text-sm bg-white border-2 border-black px-3 py-1 rounded-full shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                Card {currentFlashcardIndex + 1} / {flashcards.length}
              </span>
              <span className="font-black text-lg">{showAnswer ? 'Answer Side' : 'Prompt Side'}</span>
            </div>

            <div key={`${currentFlashcardIndex}-${showAnswer ? 'answer' : 'front'}`} className="py-10 text-center" style={{ animation: 'cardPop 260ms ease-out' }}>
              <p className="text-sm font-black uppercase tracking-[0.2em] text-gray-700 mb-4">{showAnswer ? 'Back' : 'Front'}</p>
              <h2 className="text-3xl md:text-4xl font-black leading-tight">{showAnswer ? currentFlashcard?.back : currentFlashcard?.front}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <BrutalButton onClick={() => { setCurrentFlashcardIndex((index) => Math.max(index - 1, 0)); setShowAnswer(false); }} disabled={currentFlashcardIndex === 0} bgColor="bg-white">Previous</BrutalButton>
              <BrutalButton onClick={() => setShowAnswer((value) => !value)} bgColor="bg-black" className="text-white">Flip Card</BrutalButton>
              <BrutalButton onClick={() => { moveToNextFlashcard(); }} bgColor="bg-white">Skip</BrutalButton>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <BrutalButton onClick={() => markFlashcardConfidence(false)} bgColor="bg-red-300" className="gap-2">
                <X className="w-4 h-4" /> Need Review
              </BrutalButton>
              <BrutalButton onClick={() => markFlashcardConfidence(true)} bgColor="bg-green-300" className="gap-2">
                <Check className="w-4 h-4" /> I Know This
              </BrutalButton>
            </div>
          </BrutalCard>
          )}

          {flashcardsFinished && (
            <BrutalCard bgColor="bg-yellow-300" className="p-8 text-center" >
              <div style={{ animation: 'pulseIn 300ms ease-out' }}>
                <h3 className="text-4xl font-black mb-2">Flashcard Round Complete</h3>
                <p className="text-xl font-bold mb-2">Confidence score: {knownCount} / {flashcards.length}</p>
                <p className="font-black text-2xl bg-white inline-block border-4 border-black rounded-xl px-4 py-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  {confidenceRate}%
                </p>
                <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                  <BrutalButton
                    onClick={() => {
                      setFlashcardDeck(shuffleArray(material.flashcards ?? []));
                      setKnownFlashcards({});
                      setCurrentFlashcardIndex(0);
                      setShowAnswer(false);
                      setFlashcardsFinished(false);
                    }}
                    bgColor="bg-black"
                    className="text-white"
                  >
                    Retry With New Shuffle
                  </BrutalButton>
                  <BrutalButton onClick={onBack} bgColor="bg-white">Back To Library</BrutalButton>
                </div>
              </div>
            </BrutalCard>
          )}

          <BrutalCard bgColor="bg-white" className="p-6">
            <h3 className="text-xl font-black mb-3">Confidence Tracker</h3>
            <div className="flex justify-between items-center mb-2">
              <p className="font-bold">Known Cards</p>
              <p className="font-black">{knownCount}/{flashcards.length} ({confidenceRate}%)</p>
            </div>
            <div className="w-full bg-white border-4 border-black rounded-full h-5 mb-4 overflow-hidden shadow-[inset_0px_2px_4px_rgba(0,0,0,0.1)]">
              <div className="bg-green-400 h-full border-r-4 border-black" style={{ width: `${confidenceRate}%`, transition: 'width 260ms ease' }}></div>
            </div>
            <p className="font-medium text-gray-700">Tap “I Know This” or “Need Review” per card to get a quick confidence snapshot for this deck.</p>
          </BrutalCard>
        </div>
      )}

      {material.type === 'quiz' && (
        <div className="space-y-6">
          <BrutalCard bgColor="bg-teal-300" className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-2xl font-black">Quiz Mode</h2>
              <p className="font-medium text-gray-800">Questions and options are shuffled each run. Answer one by one, then see your score at the end.</p>
            </div>
            <div className="bg-white border-4 border-black rounded-xl px-4 py-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-black text-lg">
              Score: {correctCount} / {quizDeck.length || 0}
            </div>
          </BrutalCard>

          {!quizStarted && !quizFinished && (
            <BrutalCard bgColor="bg-white" className="p-8 text-center">
              <h3 className="text-3xl font-black mb-2">Ready For A Shuffled Run?</h3>
              <p className="font-medium text-gray-700 mb-6">You will get one question at a time. Final score appears after the last question.</p>
              <BrutalButton onClick={() => setQuizStarted(true)} bgColor="bg-black" className="text-white mx-auto">
                Start Quiz
              </BrutalButton>
            </BrutalCard>
          )}

          {quizStarted && !quizFinished && currentQuizQuestion && (
            <BrutalCard key={`quiz-q-${currentQuizIndex}`} bgColor="bg-white" className="p-6" >
              <div style={{ animation: 'pulseIn 260ms ease-out' }}>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-2xl font-black">Question {currentQuizIndex + 1} / {quizDeck.length}</h3>
                  <span className="font-black bg-yellow-300 border-2 border-black rounded-full px-3 py-1">{Math.round(((currentQuizIndex + 1) / quizDeck.length) * 100)}%</span>
                </div>
                <p className="text-2xl font-black mb-6">{currentQuizQuestion.question}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  {currentQuizQuestion.options.map((option, optionIndex) => {
                    const isSelected = currentSelection === optionIndex;

                    return (
                      <button
                        key={`${currentQuizIndex}-${optionIndex}`}
                        onClick={() => setCurrentSelection(optionIndex)}
                        className={`text-left p-4 border-4 border-black rounded-xl font-bold shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all hover:-translate-y-1 ${isSelected ? 'bg-pink-300 -translate-y-1 -translate-x-1 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]' : 'bg-white'}`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="w-8 h-8 rounded-full border-2 border-black bg-white flex items-center justify-center font-black flex-shrink-0">
                            {String.fromCharCode(65 + optionIndex)}
                          </span>
                          <span>{option}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <BrutalButton onClick={submitCurrentQuizAnswer} disabled={currentSelection == null} bgColor="bg-black" className="text-white gap-2">
                    {currentQuizIndex >= quizDeck.length - 1 ? 'Finish Quiz' : 'Next Question'}
                  </BrutalButton>
                </div>
              </div>
            </BrutalCard>
          )}

          {quizFinished && (
            <div className="space-y-6">
              <BrutalCard bgColor="bg-yellow-300" className="p-8 text-center" >
                <div style={{ animation: 'pulseIn 320ms ease-out' }}>
                  <h3 className="text-4xl font-black mb-2">Quiz Complete</h3>
                  <p className="text-xl font-bold mb-2">You scored {correctCount} out of {quizDeck.length}</p>
                  <p className="font-black text-2xl bg-white inline-block border-4 border-black rounded-xl px-4 py-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    {quizDeck.length ? Math.round((correctCount / quizDeck.length) * 100) : 0}%
                  </p>
                </div>
              </BrutalCard>

              {quizResults.map((result, index) => (
                <BrutalCard key={`result-${index}`} bgColor={result.isCorrect ? 'bg-green-200' : 'bg-red-200'} className="p-5">
                  <p className="font-black mb-2">{index + 1}. {result.question}</p>
                  <p className="font-medium">Your answer: <span className="font-black">{result.options[result.selectedIndex]}</span></p>
                  {!result.isCorrect && (
                    <p className="font-medium">Correct answer: <span className="font-black">{result.options[result.correctIndex]}</span></p>
                  )}
                </BrutalCard>
              ))}

              <div className="flex justify-end">
                <BrutalButton
                  onClick={() => {
                    setQuizStarted(false);
                    setQuizFinished(false);
                    setQuizResults([]);
                    setCurrentQuizIndex(0);
                    setCurrentSelection(null);
                    const reshuffled = shuffleArray((material.quiz_questions ?? []).map((question) => {
                      const optionObjects = (question.options ?? []).map((option, index) => ({ label: option, originalIndex: index }));
                      const shuffledOptions = shuffleArray(optionObjects);
                      const shuffledCorrectIndex = shuffledOptions.findIndex((option) => option.originalIndex === question.correct_index);

                      return {
                        ...question,
                        options: shuffledOptions.map((option) => option.label),
                        shuffled_correct_index: shuffledCorrectIndex,
                      };
                    }));
                    setQuizDeck(reshuffled);
                  }}
                  bgColor="bg-black"
                  className="text-white"
                >
                  Retry With New Shuffle
                </BrutalButton>
              </div>
            </div>
          )}
        </div>
      )}

      {material.type === 'reviewer' && (
        <div className="space-y-6">
          <BrutalCard bgColor="bg-pink-300" className="p-6">
            <h2 className="text-2xl font-black mb-2">Reviewer Mode</h2>
            <p className="font-medium text-gray-800">Long-form notes stay editable, but this reading view keeps the same dashboard visual identity.</p>
          </BrutalCard>

          <BrutalCard bgColor="bg-white" className="p-6 md:p-8 overflow-hidden">
            {reviewerContentText.trim().length === 0 ? (
              <p className="font-medium text-gray-600">{meta.emptyLabel}</p>
            ) : (
              <div className="border-4 border-black rounded-2xl p-5 bg-[#fcfcfc] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] max-h-[70vh] overflow-y-auto overflow-x-hidden">
                <p className="text-lg leading-relaxed font-medium whitespace-pre-wrap break-words">{renderReviewerInlineText(reviewerContentText)}</p>
              </div>
            )}
          </BrutalCard>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [activeView, setActiveView] = useState('dashboard');
  const [displayView, setDisplayView] = useState('dashboard');
  const [isExiting, setIsExiting] = useState(false);
  const [user, setUser] = useState({ name: '...', email: '...', avatar: null, prompt_tokens: 0, upload_tokens: 0 });
  const [materials, setMaterials] = useState([]);
  const [recentMaterials, setRecentMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(true);
  const [materialsError, setMaterialsError] = useState('');
  const [isSavingMaterial, setIsSavingMaterial] = useState(false);
  const [isGeneratingMaterial, setIsGeneratingMaterial] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [toast, setToast] = useState({ visible: false, message: '', tone: 'success' });
  const [deleteConfirm, setDeleteConfirm] = useState({ visible: false, material: null });
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const toastTimerRef = useRef(null);

  const decoratedMaterials = useMemo(() => materials.map(decorateMaterial), [materials]);
  const decoratedRecentMaterials = useMemo(() => recentMaterials.map(decorateMaterial), [recentMaterials]);
  const isSidebarExpanded = isSidebarHovered || isMobileSidebarOpen;

  const showToast = (message, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ visible: true, message, tone });
    toastTimerRef.current = setTimeout(() => setToast(prev => ({ ...prev, visible: false })), 3200);
  };

  const setCurrentView = (view) => {
    if (view === activeView) return;

    setActiveView(view);
    setIsMobileSidebarOpen(false);
    setIsExiting(true);

    setTimeout(() => {
      setDisplayView(view);
      setIsExiting(false);
    }, 220);
  };

  async function performLogout() {
    const token = localStorage.getItem('auth_token');

    try {
      if (token) {
        await fetch(`${API_BASE}/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        });
      }
    } catch (error) {
      // Intentionally ignored so local logout still succeeds.
    } finally {
      localStorage.removeItem('auth_token');
      window.location.href = '/';
    }
  }

  async function requestWithAuth(path, options = {}) {
    const token = localStorage.getItem('auth_token');

    if (!token) {
      await performLogout();
      throw new Error('Unauthorized');
    }

    const isFormData = options.body instanceof FormData;

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });

    if (response.status === 401) {
      await performLogout();
      throw new Error('Unauthorized');
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const validationErrors = data?.errors ? Object.values(data.errors).flat().join(' ') : null;
      throw new Error(validationErrors || data?.message || data?.error || 'Request failed.');
    }

    return data;
  }

  async function loadDashboardData() {
    setMaterialsLoading(true);
    setMaterialsError('');

    try {
      const [userData, materialData, recentData] = await Promise.all([
        requestWithAuth('/user'),
        requestWithAuth('/materials'),
        requestWithAuth('/materials/recent'),
      ]);

      setUser(userData);
      setMaterials(materialData);
      setRecentMaterials(Array.isArray(recentData) ? recentData : []);
    } catch (error) {
      if (error.message !== 'Unauthorized') {
        setMaterialsError(error.message || 'Failed to load materials.');
      }
    } finally {
      setMaterialsLoading(false);
    }
  }

  useEffect(() => {
    loadDashboardData();
  }, []);

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await performLogout();
  };

  const handleEditProfileClick = () => {
    setProfileForm({
      name: user.name || '',
      email: user.email || '',
      current_password: '',
      password: '',
      password_confirmation: '',
    });
    setIsEditingProfile(true);
  };

  const closeProfileModal = () => {
    setShowProfileModal(false);
    setIsEditingProfile(false);
    setIsSavingProfile(false);
    setProfileForm({
      name: '',
      email: '',
      current_password: '',
      password: '',
      password_confirmation: '',
    });
  };

  const handleSaveProfile = async () => {
    const trimmedName = profileForm.name.trim();

    if (trimmedName.length < 2) {
      showToast('Name must be at least 2 characters.', 'error');
      return;
    }

    const wantsPasswordChange = Boolean(profileForm.password || profileForm.password_confirmation || profileForm.current_password);
    if (wantsPasswordChange && !profileForm.current_password) {
      showToast('Enter your current password to change password.', 'error');
      return;
    }

    setIsSavingProfile(true);

    try {
      const payload = {
        name: trimmedName,
      };

      if (wantsPasswordChange) {
        payload.current_password = profileForm.current_password;
        payload.password = profileForm.password;
        payload.password_confirmation = profileForm.password_confirmation;
      }

      const data = await requestWithAuth('/user', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      setUser((current) => ({
        ...current,
        name: data?.user?.name ?? trimmedName,
        email: data?.user?.email ?? current.email,
      }));

      setProfileForm((current) => ({
        ...current,
        current_password: '',
        password: '',
        password_confirmation: '',
      }));
      setIsEditingProfile(false);
      showToast('Settings updated successfully.', 'success');
    } catch (error) {
      showToast(error.message || 'Failed to update settings.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const upsertMaterial = (nextMaterial) => {
    setMaterials((current) => {
      const existingIndex = current.findIndex((item) => item.id === nextMaterial.id);

      if (existingIndex === -1) {
        return [nextMaterial, ...current];
      }

      const copy = [...current];
      copy[existingIndex] = nextMaterial;
      return copy;
    });
  };

  const handleCreateManual = () => {
    setEditingMaterial(emptyDraft());
    setCurrentView('create-manual');
  };

  const handleEditMaterial = (material) => {
    setEditingMaterial(material);
    setCurrentView('create-manual');
  };

  const handleStudyMaterial = async (material) => {
    if (material?.can_edit === false && material?.share_token) {
      window.location.href = `/shared/${material.share_token}`;
      return;
    }

    let openedMaterial = material;

    if (material?.id) {
      try {
        const latestMaterial = await requestWithAuth(`/materials/${material.id}`);
        openedMaterial = latestMaterial;

        setRecentMaterials((current) => {
          const withoutCurrent = current.filter((item) => item.id !== latestMaterial.id);
          return [latestMaterial, ...withoutCurrent].slice(0, 8);
        });

        setMaterials((current) => current.map((item) => (
          item.id === latestMaterial.id ? latestMaterial : item
        )));
      } catch (error) {
        setMaterialsError(error.message || 'Unable to open material right now.');
      }
    }

    setSelectedMaterial(openedMaterial);
    setCurrentView('study-material');
  };

  const handleSaveMaterial = async (payload) => {
    setIsSavingMaterial(true);

    try {
      const savedMaterial = editingMaterial?.id
        ? await requestWithAuth(`/materials/${editingMaterial.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await requestWithAuth('/materials', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      upsertMaterial(savedMaterial);
      setEditingMaterial(savedMaterial);
      setSelectedMaterial(savedMaterial);
      setCurrentView('study-material');
      return savedMaterial;
    } finally {
      setIsSavingMaterial(false);
    }
  };

  const handleGenerateMaterial = async (payload) => {
    setIsGeneratingMaterial(true);

    try {
      const formData = new FormData();
      formData.append('title', payload.title ?? '');
      formData.append('type', payload.type);
      formData.append('difficulty', payload.difficulty ?? 'medium');

      if (!payload.source_file) {
        formData.append('prompt', payload.prompt ?? '');
      }

      if (payload.item_count != null) {
        formData.append('item_count', String(payload.item_count));
      }

      if (payload.source_file) {
        formData.append('source_file', payload.source_file);
      }

      const generatedMaterial = await requestWithAuth('/materials/generate', {
        method: 'POST',
        body: formData,
      });

      const { user_tokens: userTokens, ...materialPayload } = generatedMaterial;

      if (userTokens) {
        setUser((current) => ({
          ...current,
          prompt_tokens: userTokens.prompt_tokens,
          upload_tokens: userTokens.upload_tokens,
        }));
      }

      upsertMaterial(materialPayload);
      setSelectedMaterial(materialPayload);
      setEditingMaterial(materialPayload);
      setCurrentView('study-material');
      return materialPayload;
    } finally {
      setIsGeneratingMaterial(false);
    }
  };

  const handleDeleteMaterial = (material) => {
    setDeleteConfirm({ visible: true, material });
  };

  const executeDeleteMaterial = async () => {
    const material = deleteConfirm.material;
    setDeleteConfirm({ visible: false, material: null });
    if (!material) return;

    setDeletingId(material.id);

    try {
      await requestWithAuth(`/materials/${material.id}`, { method: 'DELETE' });
      setMaterials((current) => current.filter((item) => item.id !== material.id));

      if (selectedMaterial?.id === material.id) {
        setSelectedMaterial(null);
      }

      if (editingMaterial?.id === material.id) {
        setEditingMaterial(null);
      }

      if (displayView === 'study-material' || displayView === 'create-manual') {
        setCurrentView('library');
      }
    } catch (error) {
      setMaterialsError(error.message || 'Failed to delete material.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleShareMaterial = async (material, mode = 'copy') => {
    try {
      const isPublic = mode === 'private' ? false : true;
      const data = await requestWithAuth(`/materials/${material.id}/share`, {
        method: 'POST',
        body: JSON.stringify({ is_public: isPublic }),
      });

      setMaterials((current) => current.map((item) => (
        item.id === material.id
          ? {
              ...item,
              is_public: Boolean(data?.is_public),
              share_token: data?.share_token ?? item.share_token,
            }
          : item
      )));

      setRecentMaterials((current) => current.map((item) => (
        item.id === material.id
          ? {
              ...item,
              is_public: Boolean(data?.is_public),
              share_token: data?.share_token ?? item.share_token,
            }
          : item
      )));

      if (selectedMaterial?.id === material.id) {
        setSelectedMaterial((current) => (current ? {
          ...current,
          is_public: Boolean(data?.is_public),
          share_token: data?.share_token ?? current.share_token,
        } : current));
      }

      if (mode === 'private') {
        showToast('Material is now private. Shared link access is disabled.', 'info');
        return;
      }

      if (data?.share_url) {
        await navigator.clipboard.writeText(data.share_url);
        showToast('Share link copied to clipboard!', 'success');
      }
    } catch (error) {
      setMaterialsError(error.message || 'Failed to update sharing settings.');
    }
  };

  const handleCreateMaterialFromChat = async ({ type, prompt, difficulty, item_count, tone, source_file }) => {
    const generatedMaterial = await handleGenerateMaterial({
      title: '',
      type: type || 'flashcards',
      prompt: prompt || '',
      difficulty: difficulty || 'medium',
      item_count: item_count || 10,
      tone: tone || 'clear and concise',
      source_file: source_file || null,
    });

    await loadDashboardData();
    return generatedMaterial;
  };

  const handleProgressUpdate = async (materialId, progress) => {
    const normalizedProgress = Math.max(0, Math.min(100, Number(progress) || 0));

    try {
      setMaterialsError('');

      const updated = await requestWithAuth(`/materials/${materialId}/progress`, {
        method: 'PATCH',
        body: JSON.stringify({ progress: normalizedProgress }),
      });

      const safeUpdated = (updated && typeof updated === 'object') ? updated : {};

      setMaterials((current) => current.map((item) => (
        item.id === materialId
          ? {
              ...item,
              ...safeUpdated,
              progress: safeUpdated?.progress ?? normalizedProgress,
              reviewer_content: safeUpdated?.reviewer_content ?? item.reviewer_content,
              flashcards: safeUpdated?.flashcards ?? item.flashcards,
              quiz_questions: safeUpdated?.quiz_questions ?? item.quiz_questions,
            }
          : item
      )));

      setSelectedMaterial((current) => (current?.id === materialId
        ? {
            ...current,
            ...safeUpdated,
            progress: safeUpdated?.progress ?? normalizedProgress,
            reviewer_content: safeUpdated?.reviewer_content ?? current.reviewer_content,
            flashcards: safeUpdated?.flashcards ?? current.flashcards,
            quiz_questions: safeUpdated?.quiz_questions ?? current.quiz_questions,
          }
        : current));
      return true;
    } catch (error) {
      setMaterialsError(error.message || 'Failed to save study progress.');
      return false;
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-black font-sans selection:bg-pink-300 overflow-x-hidden pb-20 md:pb-0">
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <BrutalCard className="p-8 w-full max-w-sm relative animate-in fade-in zoom-in duration-200 text-center" bgColor="bg-white">
            <button onClick={() => setShowLogoutModal(false)} className="absolute -top-4 -right-4 w-10 h-10 bg-white border-4 border-black rounded-full flex items-center justify-center z-20 hover:scale-110 hover:bg-pink-300 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <X className="w-5 h-5" strokeWidth={3} />
            </button>
            <div className="bg-red-400 w-16 h-16 border-4 border-black rounded-full flex items-center justify-center mx-auto mb-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <LogOut className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-black mb-2">Leaving so soon?</h2>
            <p className="font-medium text-gray-600 mb-8">Are you sure you want to log out of your account?</p>
            <div className="flex gap-4">
              <BrutalButton onClick={() => setShowLogoutModal(false)} className="flex-1 py-2" bgColor="bg-white">Cancel</BrutalButton>
              <BrutalButton onClick={confirmLogout} className="flex-1 py-2 text-white" bgColor="bg-red-500">Log Out</BrutalButton>
            </div>
          </BrutalCard>
        </div>
      )}

      {deleteConfirm.visible && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <BrutalCard className="p-8 w-full max-w-sm relative animate-in fade-in zoom-in duration-200 text-center" bgColor="bg-white">
            <button onClick={() => setDeleteConfirm({ visible: false, material: null })} className="absolute -top-4 -right-4 w-10 h-10 bg-white border-4 border-black rounded-full flex items-center justify-center z-20 hover:scale-110 hover:bg-pink-300 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <X className="w-5 h-5" strokeWidth={3} />
            </button>
            <div className="bg-red-400 w-16 h-16 border-4 border-black rounded-full flex items-center justify-center mx-auto mb-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <Trash2 className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-black mb-2">Delete Material?</h2>
            <p className="font-medium text-gray-600 mb-2">You're about to permanently delete:</p>
            <p className="font-black text-lg mb-6 bg-gray-100 border-2 border-black rounded-xl px-3 py-2 break-words">{deleteConfirm.material?.title}</p>
            <div className="flex gap-4">
              <BrutalButton onClick={() => setDeleteConfirm({ visible: false, material: null })} className="flex-1 py-2" bgColor="bg-white">Cancel</BrutalButton>
              <BrutalButton onClick={executeDeleteMaterial} className="flex-1 py-2 text-white" bgColor="bg-red-500">Delete</BrutalButton>
            </div>
          </BrutalCard>
        </div>
      )}

      {toast.visible && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[110] animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className={`flex items-center gap-3 border-4 border-black rounded-2xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] px-5 py-3 font-bold text-black ${toast.tone === 'success' ? 'bg-green-300' : toast.tone === 'info' ? 'bg-yellow-300' : 'bg-red-300'}`}>
            <Check className="w-5 h-5 flex-shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}


      {showProfileModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <BrutalCard className="p-6 md:p-8 w-full max-w-2xl relative animate-in fade-in zoom-in duration-200" bgColor="bg-white">
            <button onClick={closeProfileModal} className="absolute -top-4 -right-4 w-10 h-10 bg-white border-4 border-black rounded-full flex items-center justify-center z-20 hover:scale-110 hover:bg-pink-300 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <X className="w-5 h-5" strokeWidth={3} />
            </button>

            {!isEditingProfile ? (
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row items-center md:items-start gap-5">
                  <div className="w-24 h-24 bg-teal-300 border-4 border-black rounded-full flex items-center justify-center overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    {user.avatar ? <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" /> : <User className="w-10 h-10 text-black" />}
                  </div>
                  <div className="flex-1 text-center md:text-left">
                    <h2 className="text-3xl font-black">Account Settings</h2>
                    <p className="font-bold text-gray-700 mt-1">{user.name}</p>
                    <p className="font-medium text-gray-500">{user.email}</p>
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mt-3">Your account updates now save directly to the backend.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="border-4 border-black rounded-xl p-4 bg-yellow-200 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                    <p className="text-xs font-black uppercase tracking-wider text-gray-700">Total Sets</p>
                    <p className="text-3xl font-black">{materials.length}</p>
                  </div>
                  <div className="border-4 border-black rounded-xl p-4 bg-green-200 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                    <p className="text-xs font-black uppercase tracking-wider text-gray-700">Completed</p>
                    <p className="text-3xl font-black">{materials.filter((item) => Number(item.progress || 0) >= 100).length}</p>
                  </div>
                  <div className="border-4 border-black rounded-xl p-4 bg-pink-200 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                    <p className="text-xs font-black uppercase tracking-wider text-gray-700">Recent Opened</p>
                    <p className="text-3xl font-black">{recentMaterials.length}</p>
                  </div>
                </div>

                <div className="w-full space-y-3">
                  <BrutalButton onClick={handleEditProfileClick} className="w-full py-3 flex items-center justify-center gap-2" bgColor="bg-white">
                    <Settings className="w-4 h-4" /> Edit Name and Password
                  </BrutalButton>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <h2 className="text-2xl md:text-3xl font-black text-center">Edit Settings</h2>
                <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-sm mb-1 block">Full Name</label>
                    <input type="text" value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} className="w-full px-4 py-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-pink-300 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" />
                  </div>
                  <div>
                    <label className="font-bold text-sm mb-1 block">Email Address</label>
                    <input type="email" value={profileForm.email} disabled className="w-full px-4 py-3 border-4 border-black rounded-xl font-medium bg-gray-100 text-gray-600 cursor-not-allowed shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" />
                    <p className="text-xs font-bold text-gray-500 mt-2">Email edits are disabled for now.</p>
                  </div>
                </div>

                <div className="border-4 border-black rounded-xl bg-[#fff7e6] p-4 space-y-4">
                  <h3 className="font-black text-lg">Change Password (Optional)</h3>
                  <div>
                    <label className="font-bold text-sm mb-1 block">Current Password</label>
                    <input type="password" value={profileForm.current_password} onChange={(event) => setProfileForm({ ...profileForm, current_password: event.target.value })} className="w-full px-4 py-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-yellow-300 transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="font-bold text-sm mb-1 block">New Password</label>
                      <input type="password" value={profileForm.password} onChange={(event) => setProfileForm({ ...profileForm, password: event.target.value })} className="w-full px-4 py-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-yellow-300 transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]" />
                    </div>
                    <div>
                      <label className="font-bold text-sm mb-1 block">Confirm New Password</label>
                      <input type="password" value={profileForm.password_confirmation} onChange={(event) => setProfileForm({ ...profileForm, password_confirmation: event.target.value })} className="w-full px-4 py-3 border-4 border-black rounded-xl font-medium focus:outline-none focus:ring-4 focus:ring-yellow-300 transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]" />
                    </div>
                  </div>
                </div>

                <div className="pt-1 flex flex-col sm:flex-row gap-3 w-full">
                  <BrutalButton onClick={() => setIsEditingProfile(false)} className="flex-1 py-3 text-sm" bgColor="bg-gray-200" disabled={isSavingProfile}>Back</BrutalButton>
                  <BrutalButton onClick={handleSaveProfile} className="flex-1 py-3 text-sm gap-2" bgColor="bg-teal-400" disabled={isSavingProfile}>
                    {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    {isSavingProfile ? 'Saving...' : 'Save Settings'}
                  </BrutalButton>
                </div>
              </div>
            )}
          </BrutalCard>
        </div>
      )}

      <div className="fixed inset-0 pointer-events-none -z-50 overflow-hidden opacity-10">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-pink-500 transform skew-x-12 translate-x-1/2"></div>
      </div>

      <button onClick={() => setIsMobileSidebarOpen(true)} className="md:hidden fixed top-5 left-4 z-40 bg-white border-4 border-black rounded-xl px-3 py-2 font-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-200 transition-all">
        Menu
      </button>

      {isMobileSidebarOpen && <div className="md:hidden fixed inset-0 bg-black/40 z-40" onClick={() => setIsMobileSidebarOpen(false)}></div>}

      <aside
        className={`fixed top-0 left-0 h-screen z-50 bg-[#fffdf7] border-r-4 border-black flex flex-col transition-all duration-300 ease-out shadow-[8px_0px_0px_0px_rgba(0,0,0,1)] ${isSidebarHovered ? 'md:w-[18rem]' : 'md:w-[6.75rem]'} ${isMobileSidebarOpen ? 'w-[18rem] translate-x-0' : 'w-[18rem] -translate-x-full md:translate-x-0'}`}
        onMouseEnter={() => setIsSidebarHovered(true)}
        onMouseLeave={() => setIsSidebarHovered(false)}
      >
        <div className="p-4 border-b-4 border-black flex items-center min-h-[88px] justify-between gap-3">
          <div onClick={() => setCurrentView('dashboard')} className="cursor-pointer grid grid-cols-[40px_auto] items-center w-full gap-3">
            <AppLogo className="w-10 h-10 flex-none shrink-0" />
            <div className={`${isSidebarExpanded ? 'w-[180px] opacity-100' : 'md:w-0 md:opacity-0'} overflow-hidden whitespace-nowrap`}>
              <p className="text-2xl font-black tracking-tighter">FlashMaster</p>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Study Command Center</p>
            </div>
          </div>
          <button onClick={() => setIsMobileSidebarOpen(false)} className="md:hidden w-10 h-10 rounded-xl border-4 border-black bg-white flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <X className="w-4 h-4" strokeWidth={3} />
          </button>
        </div>

        <div className="flex-1 px-3 py-4 space-y-3 overflow-y-auto">
          {[
            { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
            { key: 'library', label: 'My Library', icon: Library },
            { key: 'ai-generate', label: 'AI Generate', icon: Wand2 },
            { key: 'create-manual', label: 'Create Manual', icon: Plus },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.key;

            return (
              <button
                key={item.key}
                onClick={() => {
                  if (item.key === 'create-manual') {
                    setIsMobileSidebarOpen(false);
                    handleCreateManual();
                    return;
                  }

                  setCurrentView(item.key);
                }}
                className={`w-full flex items-center justify-start gap-3 rounded-2xl border-4 border-black px-4 py-3 font-black transition-colors duration-200 ${isActive ? 'bg-pink-300 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]' : 'bg-white hover:bg-yellow-200 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'}`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className={`${isSidebarExpanded ? 'w-[180px] opacity-100' : 'md:w-0 md:opacity-0'} overflow-hidden whitespace-nowrap`}>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 border-t-4 border-dashed border-black/20 space-y-3">
            <div className="rounded-2xl border-4 border-black bg-[#fff4c2] p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <div className="flex items-center mb-3 gap-3">
                <Bot className="w-5 h-5 flex-shrink-0" />
                <div className={`${isSidebarExpanded ? 'w-[180px] opacity-100' : 'md:w-0 md:opacity-0'} overflow-hidden whitespace-nowrap`}>
                  <p className="text-xs font-black uppercase tracking-wider text-gray-600">Prompt Tokens</p>
                  <p className="text-2xl font-black leading-none">{user.prompt_tokens ?? 0}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 flex-shrink-0" />
                <div className={`${isSidebarExpanded ? 'w-[180px] opacity-100' : 'md:w-0 md:opacity-0'} overflow-hidden whitespace-nowrap`}>
                  <p className="text-xs font-black uppercase tracking-wider text-gray-600">Upload Tokens</p>
                  <p className="text-2xl font-black leading-none">{user.upload_tokens ?? 0}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3 border-t-4 border-black bg-[#fcfcfc] space-y-3">
          <button onClick={() => setShowProfileModal(true)} className="w-full flex items-center gap-3 rounded-2xl border-4 border-black bg-white px-3 py-3 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-yellow-200 transition-colors">
            <div className="w-10 h-10 bg-teal-300 border-2 border-black rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
              {user.avatar ? <img src={user.avatar} alt="User avatar" className="w-full h-full object-cover" /> : <User className="w-5 h-5 text-black" />}
            </div>
            <div className={`${isSidebarExpanded ? 'w-[180px] opacity-100' : 'md:w-0 md:opacity-0'} overflow-hidden whitespace-nowrap text-left`}>
              <p className="font-black truncate max-w-[180px]">{user.name}</p>
              <p className="text-xs font-bold text-gray-500 truncate max-w-[180px]">{user.email}</p>
            </div>
          </button>

          <button onClick={() => setShowLogoutModal(true)} className="w-full flex items-center gap-3 rounded-2xl border-4 border-black bg-pink-200 px-4 py-3 font-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:bg-pink-300 transition-colors">
            <LogOut className="w-5 h-5 flex-shrink-0" />
            <span className={`${isSidebarExpanded ? 'w-[120px] opacity-100' : 'md:w-0 md:opacity-0'} overflow-hidden whitespace-nowrap`}>Log Out</span>
          </button>
        </div>
      </aside>

      <ChatWidget
        isDarkMode={false}
        setCurrentView={setCurrentView}
        setShowProfileModal={setShowProfileModal}
        setShowLogoutModal={setShowLogoutModal}
        onLogout={performLogout}
        onCreateMaterialFromChat={handleCreateMaterialFromChat}
      />
      <style>{PAGE_ANIM_STYLES}</style>

      <main className={`pt-24 md:pt-10 pb-24 md:pb-12 px-4 sm:px-6 lg:px-8 transition-[margin,padding] duration-300 ${isSidebarHovered ? 'md:ml-[18rem]' : 'md:ml-[6.75rem]'}`}>
        <div className="max-w-7xl mx-auto">
          {materialsError && displayView !== 'library' && <StatusBanner tone="red" message={materialsError} />}

          <div
            key={displayView}
            style={{
              animation: isExiting ? 'pageExit 0.22s cubic-bezier(0.4,0,0.2,1) forwards' : 'pageEnter 0.32s cubic-bezier(0.4,0,0.2,1) forwards',
            }}
          >
          {displayView === 'dashboard' && (
            <DashboardHomeView
              user={user}
              materials={decoratedMaterials}
              recentMaterials={decoratedRecentMaterials}
              isLoading={materialsLoading}
              onCreateManual={handleCreateManual}
              onGenerate={() => setCurrentView('ai-generate')}
              onOpenLibrary={() => setCurrentView('library')}
              onEditMaterial={handleEditMaterial}
              onStudyMaterial={handleStudyMaterial}
              onShareMaterial={handleShareMaterial}
            />
          )}

          {displayView === 'library' && (
            <LibraryView
              materials={decoratedMaterials}
              isLoading={materialsLoading}
              error={materialsError}
              deletingId={deletingId}
              onRefresh={loadDashboardData}
              onCreateNew={handleCreateManual}
              onEditMaterial={handleEditMaterial}
              onDeleteMaterial={handleDeleteMaterial}
              onStudyMaterial={handleStudyMaterial}
              onShareMaterial={handleShareMaterial}
            />
          )}

          {displayView === 'ai-generate' && (
            <AIGenerateView
              isGenerating={isGeneratingMaterial}
              onGenerate={handleGenerateMaterial}
              onBack={() => setCurrentView('library')}
              user={user}
            />
          )}

          {displayView === 'create-manual' && (
            <CreateManualView
              material={editingMaterial}
              isSaving={isSavingMaterial}
              deletingId={deletingId}
              onSave={handleSaveMaterial}
              onDelete={handleDeleteMaterial}
              onCancel={() => setCurrentView('library')}
            />
          )}

          {displayView === 'study-material' && (
            <StudyMaterialView
              material={selectedMaterial}
              onBack={() => setCurrentView('library')}
              onEdit={handleEditMaterial}
              onProgress={handleProgressUpdate}
            />
          )}
          </div>
        </div>
      </main>
    </div>
  );
}