import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  FileText,
  Image,
  Mic,
  Globe,
  Layers,
  Microscope,
  Wifi,
  Save,
  Menu,
  X,
  Copy,
  Download,
  Plus,
  Trash2,
  Moon,
  Sun,
  Settings,
  AlertTriangle,
  Info,
  Play,
  RotateCw,
  Type,
  Code,
  Terminal,
  ShieldAlert,
  Search,
  Zap,
  Upload,
  AlertCircle,
  CheckCircle,
  Maximize,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TOOLS, getToolById, CATEGORIES } from '@/registry/tools';
import type {
  CategoryId,
  InputType,
  ToolResult,
  NotebookEntry,
  AppSettings,
  DetectedFormat,
  FileInfo,
} from '@/types';
import { detectInput, getMagicBytes } from '@/lib/identification';
import {
  getNotebook,
  saveNotebookEntry,
  updateNotebookEntry,
  deleteNotebookEntry,
  getSettings,
  saveSettings,
  addHistoryEntry,
} from '@/lib/db';

// -------------------- Worker --------------------
let worker: Worker | null = null;
function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./lib/workers/processor.worker.ts', import.meta.url), { type: 'module' });
  }
  return worker;
}

type ProcessRequest = {
  id: string;
  toolId: string;
  inputText: string;
  inputBuffer: ArrayBuffer | null;
  extra: Record<string, any>;
};

const CATEGORY_ICONS: Record<CategoryId, React.ElementType> = {
  crypto: Type,
  image: Image,
  forensics: Microscope,
  audio: Mic,
  web: Globe,
  reverse: Layers,
  network: Wifi,
  misc: Terminal,
};

const CATEGORY_COLORS: Record<CategoryId, string> = {
  crypto: '#00f2ff',
  image: '#00f2ff',
  forensics: '#00ff88',
  audio: '#ffb300',
  web: '#ff4d4d',
  reverse: '#a855f7',
  network: '#bc13fe',
  misc: '#8a8a96',
};

const PRIORITY_BADGE: Record<'P1' | 'P2' | 'P3', { label: string; color: string }> = {
  P1: { label: 'Essential', color: '#00f2ff' },
  P2: { label: 'Standard', color: '#00ff88' },
  P3: { label: 'Advanced', color: '#8a8a96' },
};

// -------------------- Toast --------------------
type Toast = { id: string; kind: 'success' | 'error' | 'info'; message: string };
let toastId = 0;

export default function App() {
  // --- UI state ---
  const [view, setView] = useState<'workspace' | 'notebook' | 'settings'>('workspace');
  const [sidebarOpen, setSidebarOpen] = useState(typeof window !== 'undefined' ? window.innerWidth >= 1024 : true);
  const [theme, setThemeState] = useState<'dark' | 'light'>('dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // --- Input state ---
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileInfo, setFileInfo] = useState<FileInfo | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [challengeNotes, setChallengeNotes] = useState('');
  const [detected, setDetected] = useState<DetectedFormat | null>(null);

  // --- Processing state ---
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [result, setResult] = useState<ToolResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [extraParams, setExtraParams] = useState<Record<string, any>>({});

  // --- Persisted state ---
  const [settings, setSettingsState] = useState<AppSettings>({
    theme: { mode: 'dark' },
    competitionMode: { enabled: false, disabledToolIds: [], allowInternet: false },
  });

  const searchInputRef = useRef<HTMLInputElement>(null);

  // --- Theme ---
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.remove('light');
      root.classList.add('dark');
      root.style.backgroundColor = '';
      root.style.color = '';
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      root.style.backgroundColor = '#f8fafc';
      root.style.color = '#0f172a';
    }
  }, [theme]);

  // --- Load persisted ---
  useEffect(() => {
    (async () => {
      const s = await getSettings();
      setSettingsState(s);
      setThemeState(s.theme.mode);
    })();
  }, []);

  // --- Detect input when text/file changes ---
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let buffer: ArrayBuffer | null = null;
      let name = '';
      let mime = '';
      let size = 0;
      let lastModified = 0;
      if (file) {
        buffer = await file.arrayBuffer();
        name = file.name;
        mime = file.type;
        size = file.size;
        lastModified = file.lastModified;
        setArrayBuffer(buffer);
        setFileInfo({ name, size, type: mime || 'application/octet-stream', lastModified });
      } else {
        setArrayBuffer(null);
        setFileInfo(null);
      }
      const det = detectInput(buffer, name, rawText);
      if (!cancelled) setDetected(det);
    })();
    return () => { cancelled = true; };
  }, [rawText, file]);

  const toast = (kind: Toast['kind'], message: string) => {
    const id = String(++toastId);
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };

  // --- Compatible tools (deduplicated by tool id) ---
  const compatibleTools = useMemo(() => {
    if (!detected) return [];
    const t = detected.type as InputType;
    const seen = new Set<string>();
    return TOOLS.filter(
      (tool) =>
        (tool.supportedInputs.includes(t) || tool.supportedInputs.includes('text')) &&
        !settings.competitionMode.disabledToolIds.includes(tool.id) &&
        !seen.has(tool.id) &&
        (seen.add(tool.id), true),
    );
  }, [detected, settings.competitionMode]);

  const filteredTools = compatibleTools.filter(
    (tool) =>
      (!activeCategory || tool.category === activeCategory) &&
      (!searchQuery ||
        tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tool.category.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  // --- Input handlers ---
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setRawText(e.target.value);
    if (file) setFile(null);
    setDataUrl(null);
    setResult(null);
    setActiveToolId(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    handleFile(f);
  };

  const handleFile = (f: File) => {
    setFile(f);
    setRawText('');
    setResult(null);
    setActiveToolId(null);
    setExtraParams({});
    const url = URL.createObjectURL(f);
    setDataUrl(url);
    if (
      f.type.startsWith('text/') ||
      f.name.endsWith('.json') ||
      f.name.endsWith('.csv') ||
      f.name.endsWith('.txt') ||
      f.name.endsWith('.xml') ||
      f.name.endsWith('.html') ||
      f.name.endsWith('.js') ||
      f.name.endsWith('.py')
    ) {
      const reader = new FileReader();
      reader.onload = () => setRawText(reader.result as string);
      reader.readAsText(f);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const clearInput = () => {
    setFile(null);
    setRawText('');
    setDataUrl(null);
    setArrayBuffer(null);
    setFileInfo(null);
    setDetected(null);
    setResult(null);
    setActiveToolId(null);
    setExtraParams({});
    toast('info', 'Input cleared');
  };

  // --- Tool params UI ---
  const ToolParams = () => {
    const tool = activeToolId ? getToolById(activeToolId) : null;
    if (!tool) return null;
    return (
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2 px-3 py-2 border border-[#2a2a33]/50 rounded-lg bg-[#16161b]/50">
          <Code className="w-4 h-4 text-[#00f2ff]" />
          <span className="text-sm font-medium text-[#e6e6ea]">{tool.name} settings</span>
        </div>
        {tool.id === 'caesar' && (
          <div className="flex items-center gap-3">
            <label className="text-xs text-[#8a8a96] w-24">Shift value</label>
            <input
              type="number"
              min={0}
              max={25}
              value={extraParams.shift ?? 0}
              onChange={(e) => setExtraParams({ ...extraParams, shift: Number(e.target.value) || 0 })}
              className="input-field w-24"
              placeholder="0"
            />
            <span className="text-xs text-[#6b6b78]">(0–25)</span>
          </div>
        )}
        {(tool.id === 'base-convert' || tool.id === 'number-convert') && (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8a8a96]">From base</label>
              <input
                type="number"
                min={2}
                max={36}
                value={extraParams.fromBase ?? 10}
                onChange={(e) => setExtraParams({ ...extraParams, fromBase: Number(e.target.value) || 10 })}
                className="input-field"
                placeholder="10"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8a8a96]">To base</label>
              <input
                type="number"
                min={2}
                max={36}
                value={extraParams.toBase ?? 10}
                onChange={(e) => setExtraParams({ ...extraParams, toBase: Number(e.target.value) || 10 })}
                className="input-field"
                placeholder="10"
              />
            </div>
          </div>
        )}
        {tool.id === 'jwt-inspect' && (
          <div className="p-3 rounded border border-[#2a2a33]/50 bg-[#16161b]/30">
            <p className="text-xs text-[#8a8a96] mb-1">
              Paste a JWT (<span className="font-mono text-[10px]">header.payload.signature</span>).
            </p>
            <p className="text-xs text-[#ff4d4d] font-medium">
              ⚠ Signature is <strong>not verified</strong> — do not trust blindly.
            </p>
          </div>
        )}
        {tool.id === 'checksum' && (
          <div className="flex items-center gap-3">
            <label className="text-xs text-[#8a8a96] w-24">Algorithm</label>
            <select
              value={extraParams.hashAlgo ?? 'SHA-256'}
              onChange={(e) => setExtraParams({ ...extraParams, hashAlgo: e.target.value })}
              className="input-field flex-1"
            >
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-512">SHA-512</option>
              <option value="SHA-1">SHA-1</option>
            </select>
          </div>
        )}
        {tool.id === 'text-compare' && (
          <div className="flex flex-col gap-1">
            <label className="text-xs text-[#8a8a96]">Compare against (second text)</label>
            <textarea
              value={extraParams.compareB ?? ''}
              onChange={(e) => setExtraParams({ ...extraParams, compareB: e.target.value })}
              className="input-field h-24 font-mono text-xs"
              placeholder="Paste the second text here..."
            />
          </div>
        )}
      </div>
    );
  };

  // --- Run tool ---
  const runTool = useCallback(
    async (toolId: string) => {
      const tool = getToolById(toolId);
      if (!tool) return;
      if (settings.competitionMode.disabledToolIds.includes(toolId)) {
        setResult({
          success: false,
          output: '',
          explanation: '',
          technicalDetails: [],
          warnings: [],
          errors: [`Tool "${tool.name}" is disabled in competition mode.`],
          meta: {},
        });
        setActiveToolId(toolId);
        toast('error', `${tool.name} is disabled in competition mode`);
        return;
      }
      setActiveToolId(toolId);
      setResult(null);
      setProcessing(true);
      const id = crypto.randomUUID();

      // Some tools need browser APIs (Image/Canvas/AudioContext) unavailable in workers.
      const mainThreadTools = new Set(['image-info', 'qr-decode', 'audio-info', 'waveform', 'spectrum']);
      if (mainThreadTools.has(toolId)) {
        try {
          let msg: any;
          if (toolId === 'image-info') {
            const { getImageDimensions } = await import('@/lib/image');
            const info = await getImageDimensions(arrayBuffer!);
            msg = { id, success: true, output: `${info.width} x ${info.height}`, explanation: 'Image dimensions in pixels.', technicalDetails: [`Width: ${info.width}`, `Height: ${info.height}`, `Size: ${arrayBuffer?.byteLength ?? 0} bytes`], warnings: [], errors: [], meta: {} };
          } else if (toolId === 'qr-decode') {
            const { runMiscTool } = await import('@/lib/misc');
            const r = await runMiscTool('qr-decode', arrayBuffer as any, extraParams);
            msg = { id, ...(r as any) };
          } else {
            const { runAudioTool } = await import('@/lib/audio');
            const r = await runAudioTool(toolId, arrayBuffer!);
            msg = { id, ...(r as any) };
          }
          setProcessing(false);
          setResult(msg);
          if (msg.success) {
            addHistoryEntry({ inputPreview: (rawText || file?.name || '').slice(0, 80), category: tool.category, toolId, output: msg.output, timestamp: Date.now() });
            toast('success', `Completed: ${tool.name}`);
          } else {
            toast('error', msg.errors?.[0] || 'Processing failed');
          }
        } catch (err: any) {
          setProcessing(false);
          const msg = { id, success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: [err?.message || 'Processing error'], meta: {} };
          setResult(msg);
          toast('error', err?.message || 'Processing failed');
        }
        return;
      }

      const req: ProcessRequest = {
        id,
        toolId,
        inputText: rawText,
        inputBuffer: arrayBuffer,
        extra: extraParams,
      };

      const handler = (e: MessageEvent) => {
        const msg = e.data as {
          id: string;
          success: boolean;
          output: string;
          explanation: string;
          technicalDetails: string[];
          warnings: string[];
          errors: string[];
          meta: Record<string, string>;
        };
        if (msg.id !== id) return;
        getWorker()?.removeEventListener('message', handler);
        setProcessing(false);
        setResult(msg);
        if (msg.success) {
          addHistoryEntry({
            inputPreview: (rawText || file?.name || '').slice(0, 80),
            category: tool.category,
            toolId,
            output: msg.output,
            timestamp: Date.now(),
          });
          toast('success', `Completed: ${tool.name}`);
        } else {
          toast('error', msg.errors[0] || 'Processing failed');
        }
      };
      getWorker().addEventListener('message', handler);
      getWorker().postMessage({ type: 'process', ...req });

      setTimeout(() => {
        // If still processing this same request, surface a timeout.
        getWorker()?.removeEventListener('message', handler);
        setProcessing((cur) => {
          if (!cur) return cur;
          setResult({
            success: false,
            output: '',
            explanation: '',
            technicalDetails: [],
            warnings: [],
            errors: ['Processing timed out. Try a smaller input or a different tool.'],
            meta: {},
          });
          return false;
        });
      }, 30000);
    },
    [rawText, file, arrayBuffer, extraParams, settings.competitionMode],
  );

  // --- Notebook save ---
  const saveToNotebook = useCallback(() => {
    const r = result;
    if (!r || !activeToolId) return;
    const entry: Omit<NotebookEntry, 'id'> = {
      title: `Analysis: ${getToolById(activeToolId)?.name ?? activeToolId}`,
      category: getToolById(activeToolId)?.category ?? 'misc',
      description: challengeNotes,
      inputInfo: fileInfo
        ? { ...fileInfo, dataUrl: dataUrl ?? undefined, arrayBuffer: arrayBuffer ?? undefined }
        : null,
      inputText: rawText,
      operations: [activeToolId],
      observations: '',
      results: r.output,
      verificationNotes: '',
      references: getToolById(activeToolId)?.officialWebsite ?? '',
      conclusion: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    saveNotebookEntry(entry).then(() => {
      toast('success', 'Saved to notebook');
    });
  }, [result, activeToolId, challengeNotes, fileInfo, dataUrl, arrayBuffer, rawText]);

  const useOutputAsInput = () => {
    if (result?.output) {
      setRawText(result.output);
      setFile(null);
      setDataUrl(null);
      setArrayBuffer(null);
      setFileInfo(null);
      setResult(null);
      setActiveToolId(null);
      toast('info', 'Output copied to input — select a new operation');
    }
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setThemeState(next);
    saveSettings({ ...settings, theme: { mode: next } });
  };

  const toggleCompetition = () => {
    const next = !settings.competitionMode.enabled;
    saveSettings({
      ...settings,
      competitionMode: { ...settings.competitionMode, enabled: next },
    }).then(() => {
      setSettingsState({ ...settings, competitionMode: { ...settings.competitionMode, enabled: next } });
      toast(next ? 'info' : 'info', `Competition mode ${next ? 'enabled' : 'disabled'}`);
    });
  };

  // --- Keyboard shortcuts ---
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K -> focus search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      // Ctrl/Cmd + Enter -> process
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && activeToolId && !processing) {
        e.preventDefault();
        runTool(activeToolId);
      }
      // Escape -> clear selection
      if (e.key === 'Escape') {
        setActiveToolId(null);
        setResult(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeToolId, processing, runTool]);

  // ---------- Render helpers ----------
  const ToolCard = ({ tool }: { tool: typeof TOOLS[number] }) => {
    const isActive = activeToolId === tool.id;
    const disabled = settings.competitionMode.disabledToolIds.includes(tool.id);
    const color = CATEGORY_COLORS[tool.category];
    const IconEl = CATEGORY_ICONS[tool.category];
    return (
      <button
        onClick={() => runTool(tool.id)}
        disabled={disabled}
        className={`w-full flex flex-col gap-2 px-3.5 py-3 rounded-xl border transition-all duration-150 ${
          isActive
            ? `bg-[#00f2ff]/10 border-[#00f2ff]/50 shadow-[0_0_15px_rgba(0,242,255,0.10)]`
            : 'bg-[#16161b] border-[#2a2a33]/50 text-[#a1a1aa] hover:bg-[#1a1a20] hover:text-[#e6e6ea] hover:border-[#00f2ff]/30'
        } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`text-[9px] font-bold tracking-wider px-2 py-0.5 rounded bg-[#000]/40 border border-white/10 text-[${color}]`}>
              {PRIORITY_BADGE[tool.priority].label}
            </span>
            {disabled && (
              <span className="text-[9px] font-bold text-[#ff4d4d] bg-[#ff4d4d]/10 border border-[#ff4d4d]/20 px-2 py-0.5 rounded">
                LOCKED
              </span>
            )}
          </div>
          {isActive && <CheckCircle className="w-4 h-4 text-[#00f2ff]" />}
        </div>
        <div className="flex items-center gap-2">
          <IconEl className={`w-4 h-4 text-[${color}]`} />
          <span className="font-semibold text-[#e6e6ea] truncate">{tool.name}</span>
        </div>
        <p className="text-[11.5px] text-[#6b6b78] line-clamp-2 leading-snug">{tool.whenToUse}</p>
        <div className="mt-2 flex items-center justify-between text-[10px]">
          <span className="text-[#8a8a96]">{PRIORITY_BADGE[tool.priority].label}</span>
          <span className="text-[#8a8a96]">{tool.supportedInputs.join(' • ')}</span>
        </div>
      </button>
    );
  };

  // ================= RENDER =================
  return (
    <div className="min-h-screen text-[#e6e6ea] transition-colors duration-300 selection:bg-[#00f2ff] selection:text-[#0a0a0c]">
      {/* Topbar */}
      <header className="border-b border-[#2a2a33]/50 bg-[#0a0a0c]/60 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center justify-between px-5 h-16">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setView('workspace')}>
            <img src="/logo.svg" alt="" className="w-8 h-8 rounded-lg shadow-[0_0_15px_rgba(0,242,255,0.35)]" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-bold text-xl tracking-tighter text-[#00f2ff]">CTF NEXUS</span>
              <span className="font-semibold text-[10px] text-[#8a8a96] uppercase tracking-widest ml-1">PRO</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme} title="Toggle theme">
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setView('notebook')} title="Analysis notebook">
              <Save className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setView('settings')} title="Settings">
              <Settings className="w-5 h-5" />
            </Button>
            <Button onClick={() => setSidebarOpen(!sidebarOpen)} className="hidden md:block" title="Toggle sidebar">
              <Menu className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="w-80 border-r border-[#2a2a33]/50 bg-[#111114] flex flex-col shrink-0 z-20">
            <div className="p-4">
              <h2 className="text-xs font-bold text-[#00f2ff] uppercase tracking-wider mb-4">Categories</h2>
              <div className="space-y-0.5">
                <button
                  onClick={() => { setActiveCategory(null); setSearchQuery(''); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${!activeCategory ? `bg-[#00f2ff]/10 text-[#00f2ff] border border-[#00f2ff]/30` : 'text-[#8a8a96] hover:bg-[#1a1a20]'}`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" /> <span>All Tools</span>
                </button>
                {Object.entries(CATEGORIES).map(([key, cat]) => {
                  const color = CATEGORY_COLORS[key as CategoryId];
                  const Icon = CATEGORY_ICONS[key as CategoryId];
                  return (
                    <button
                      key={key}
                      onClick={() => { setActiveCategory(key as CategoryId); setSearchQuery(''); }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${activeCategory === key ? `bg-[#00f2ff]/10 text-[#00f2ff] border border-[#00f2ff]/30` : 'text-[#8a8a96] hover:bg-[#1a1a20]'}`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 text-[${color}]`} />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="p-4 border-t border-[#2a2a33]/50 mt-auto">
              <div className="flex items-center gap-2 mb-3">
                <ShieldAlert className="w-4 h-4 text-[#ff4d4d]" />
                <span className="text-xs font-medium">{settings.competitionMode.enabled ? 'COMPETITION MODE ON' : 'Competition Mode'}</span>
              </div>
              <Button variant={settings.competitionMode.enabled ? 'danger' : 'secondary'} size="sm" onClick={toggleCompetition} className="w-full">
                {settings.competitionMode.enabled ? 'Disable Competition Mode' : 'Enable Competition Mode'}
              </Button>
              <p className="text-[11px] text-[#8a8a96] mt-2">Disables organizer-restricted tools.</p>
            </div>
          </aside>
        )}

        {/* Main */}
        <main className="flex-1 flex flex-col overflow-hidden relative bg-[#0a0a0c]">
          {/* Toast container */}
          <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium shadow-lg ${
                  t.kind === 'success'
                    ? 'border-[#00ff88]/40 bg-[#00ff88]/10 text-[#00ff88]'
                    : t.kind === 'error'
                    ? 'border-[#ff4d4d]/40 bg-[#ff4d4d]/10 text-[#ff4d4d]'
                    : 'border-[#00f2ff]/40 bg-[#00f2ff]/10 text-[#00f2ff]'
                }`}
              >
                {t.kind === 'success' ? <CheckCircle className="w-4 h-4" /> : t.kind === 'error' ? <AlertCircle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                <span>{t.message}</span>
                <button
                  onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                  className="ml-2 text-[#6b6b78] hover:text-[#e6e6ea]"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {view === 'workspace' ? (
            <div className="flex-1 overflow-hidden flex">
              {/* LEFT: INPUT */}
              <div className="w-1/3 border-r border-[#2a2a33]/50 bg-[#111114] flex flex-col min-w-0">
                <div className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <FileText className="w-4 h-4 text-[#00f2ff]" />
                    <h2 className="text-xs font-bold text-[#8a8a96] uppercase tracking-wider">Input Workspace</h2>
                  </div>
                  <div className="space-y-3">
                    {/* File upload */}
                    <div
                      className="relative border-2 border-dashed border-[#2a2a33] rounded-xl bg-[#0a0a0c]/40 p-5 text-center hover:border-[#00f2ff]/50 hover:bg-[#0a0a0c]/60 transition cursor-pointer group"
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onClick={() => document.getElementById('file-upload')?.click()}
                    >
                      <input type="file" id="file-upload" onChange={handleFileSelect} className="sr-only" accept=".png,.jpg,.jpeg,.bmp,.gif,.webp,.wav,.mp3,.flac,.pdf,.txt,.csv,.zip,.tar,.gz,.elf,.exe,.pcap,.pcapng,.html,.xml,.json,.js,.ts,.py" />
                      <Upload className="w-8 h-8 text-[#00f2ff] mb-2 mx-auto" />
                      <p className="text-sm font-medium text-[#e6e6ea]">Drop a file or click to browse</p>
                      <p className="text-[11px] text-[#6b6b78] mt-1">PNG JPG WAV MP3 PDF TXT CSV ZIP ELF EXE PCAP HTML XML JSON</p>
                    </div>

                    {/* Text input */}
                    <div className="relative">
                      <textarea
                        value={rawText}
                        onChange={handleTextChange}
                        rows={7}
                        className="w-full input-field font-mono text-xs resize-none leading-relaxed"
                        placeholder="Paste text, hash, encoded string, or challenge description here..."
                        spellCheck={false}
                      />
                      <div className="absolute right-3 bottom-3 text-[10px] text-[#6b6b78]">{rawText.length} chars</div>
                    </div>

                    {/* Challenge notes */}
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-[#8a8a96]">Challenge notes (optional)</label>
                      <textarea
                        value={challengeNotes}
                        onChange={(e) => setChallengeNotes(e.target.value)}
                        rows={2}
                        className="input-field font-mono text-xs resize-none"
                        placeholder="What is this challenge about?..."
                      />
                    </div>

                    <Button size="sm" onClick={clearInput} className="w-full text-[#ff4d4d] border-[#ff4d4d]/30 hover:bg-[#ff4d4d]/10 focus:ring-[#ff4d4d]">
                      <RotateCw className="w-4 h-4 mr-2" /> Clear input
                    </Button>
                  </div>
                </div>

                {/* File info / preview */}
                {fileInfo || dataUrl ? (
                  <div className="p-5 border-t border-[#2a2a33]/50 bg-[#0a0a0c]/40 flex-1 overflow-auto">
                    <h3 className="text-xs font-bold text-[#8a8a96] uppercase tracking-wider mb-3">File / Preview</h3>
                    {dataUrl && (
                      <>
                        {dataUrl.startsWith('image/') ? (
                          <div className="flex items-center justify-center mb-3">
                            <img src={dataUrl} alt="preview" className="max-w-full max-h-64 rounded-xl border border-[#2a2a33] shadow-lg" />
                          </div>
                        ) : dataUrl.startsWith('audio/') ? (
                          <audio controls className="w-full mb-3 rounded-xl" src={dataUrl} />
                        ) : null}
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between"><span className="text-[#8a8a96]">Name</span><span className="text-[#e6e6ea] font-mono">{fileInfo?.name}</span></div>
                          <div className="flex justify-between"><span className="text-[#8a8a96]">Size</span><span className="text-[#e6e6ea]">{fileInfo?.size.toLocaleString()} bytes</span></div>
                          <div className="flex justify-between"><span className="text-[#8a8a96]">Type</span><span className="text-[#e6e6ea] font-mono">{fileInfo?.type}</span></div>
                          {arrayBuffer && (
                            <div className="flex justify-between"><span className="text-[#8a8a96]">Magic bytes</span><span className="text-[#e6e6ea] font-mono text-[10px]">{getMagicBytes(arrayBuffer)}</span></div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>

              {/* MIDDLE: OPERATIONS */}
              <div className="w-1/3 border-r border-[#2a2a33]/50 bg-[#111114] flex flex-col min-w-0">
                <div className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-bold text-[#8a8a96] uppercase tracking-wider">Operations</h2>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#6b6b78] absolute left-3 top-3" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-48 input-field pl-9 text-xs"
                        placeholder="Search tools..."
                      />
                    </div>
                  </div>

                  {detected && (rawText.trim() || file) && (
                    <div className="mb-4 p-3 rounded-xl border border-[#2a2a33]/50 bg-[#0a0a0c]/40">
                      <div className="flex items-center gap-2 mb-2">
                        <Info className="w-3 h-3 text-[#00f2ff]" />
                        <span className="text-xs font-bold text-[#00f2ff] uppercase tracking-wider">Detected format</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 rounded bg-[#000]/40 border border-[#00f2ff]/30 text-[10px] font-bold text-[#00f2ff]">
                          {detected.type}
                        </span>
                        <span className="text-xs text-[#8a8a96]">{detected.confidence}% confidence</span>
                        {detected.confidence < 100 && (
                          <span className="text-[10px] text-[#ffb300]">Heuristic — not guaranteed</span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#6b6b78] mt-2">{detected.reason}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {(['P1' as const, 'P2' as const, 'P3' as const] as const).map((p) => (
                      <button key={p} className="px-2 py-1 rounded text-[10px] border border-[#2a2a33]/50 bg-[#16161b] text-[#8a8a96] hover:border-[#00f2ff]/50 hover:text-[#00f2ff] transition">
                        {PRIORITY_BADGE[p].label}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 overflow-y-auto pr-2 space-y-1.5">
                    {filteredTools.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-center">
                        <AlertCircle className="w-10 h-10 text-[#6b6b78]/30 mb-3" />
                        <p className="text-[#8a8a96] text-sm">No compatible tools</p>
                        <p className="text-[11px] text-[#6b6b78] max-w-xs mt-1">
                          Provide an input first, or choose a different category.
                        </p>
                      </div>
                    ) : (
                      filteredTools.map((tool) => <ToolCard key={tool.id} tool={tool} />)
                    )}
                  </div>
                </div>

                {/* Tool settings + process */}
                <div className="p-4 border-t border-[#2a2a33]/50 bg-[#0a0a0c]/40">
                  <h3 className="text-[10px] font-bold text-[#8a8a96] uppercase tracking-wider mb-3">Tool settings</h3>
                  <ToolParams />
                  {activeToolId && (
                    <div className="mt-4">
                      <Button variant="primary" size="sm" onClick={() => runTool(activeToolId!)} disabled={processing} className="w-full">
                        {processing ? (
                          <span className="flex items-center gap-2">
                            <div className="w-4 h-4 border-2 border-[#00f2ff]/30 border-t-[#00f2ff] rounded-full animate-[spin-1s]"></div>
                            Processing…
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <Play className="w-4 h-4" /> Run operation
                          </span>
                        )}
                      </Button>
                      {processing && (
                        <p className="text-[11px] text-[#00f2ff] mt-2">Running in background — UI stays responsive</p>
                      )}
                    </div>
                  )}
                  <p className="text-[10px] text-[#6b6b78] mt-3">
                    💡 <span className="font-medium">Ctrl/Cmd + Enter</span> to run • <span className="font-medium">Ctrl/Cmd + K</span> to search
                  </p>
                </div>
              </div>

              {/* RIGHT: OUTPUT */}
              <div className="w-1/3 bg-[#0a0a0c] flex flex-col min-w-0">
                <div className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-bold text-[#8a8a96] uppercase tracking-wider">Output</h2>
                    <div className="flex gap-1.5">
                      {result && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => {
                            if (result.output) { navigator.clipboard.writeText(result.output); toast('success', 'Copied to clipboard'); }
                          }} title="Copy result">
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => {
                            if (result.output) {
                              const blob = new Blob([result.output], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a'); a.href = url; a.download = 'ctf-output.txt'; a.click(); URL.revokeObjectURL(url);
                              toast('success', 'Exported output.txt');
                            }
                          }} title="Export result">
                            <Download className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {processing ? (
                    <div className="flex flex-col items-center justify-center py-20">
                      <div className="w-12 h-12 border-4 border-[#2a2a33] border-t-[#00f2ff] rounded-full animate-[spin_1s_linear_infinite] mb-4"></div>
                      <p className="text-[#00f2ff] text-sm font-medium">Processing in background…</p>
                      <p className="text-[11px] text-[#6b6b78] mt-1">You can switch tabs while it runs</p>
                    </div>
                  ) : result ? (
                    <div className="space-y-4">
                      {/* Result card */}
                      <div className="p-4 rounded-xl border border-[#2a2a33] bg-[#111114]">
                        <div className="flex items-center gap-2 mb-3">
                          <Code className="w-4 h-4 text-[#00f2ff]" />
                          <h3 className="text-xs font-bold text-[#00f2ff]">Result</h3>
                          <span className={`ml-auto px-2 py-0.5 rounded text-[9px] font-bold ${result.success ? 'text-[#00ff88] border-[#00ff88]/30 bg-[#00ff88]/10 border' : 'text-[#ff4d4d] border-[#ff4d4d]/30 bg-[#ff4d4d]/10 border'}`}>
                            {result.success ? 'Success' : 'Error'}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-[#e6e6ea] whitespace-pre-wrap break-words max-h-[300px] overflow-y-auto">{result.output}</div>
                      </div>

                      {/* Explanation */}
                      <div className="p-4 rounded-xl border border-[#2a2a33] bg-[#16161b]">
                        <div className="flex items-center gap-2 mb-3">
                          <HelpCircle className="w-4 h-4 text-[#00f2ff]" />
                          <h3 className="text-xs font-bold text-[#00f2ff]">What this means</h3>
                        </div>
                        <p className="text-sm text-[#a1a1aa] leading-relaxed">{result.explanation || '(no explanation available)'}</p>
                      </div>

                      {/* Technical details */}
                      {result.technicalDetails.length && (
                        <div className="p-4 rounded-xl border border-[#2a2a33]/50 bg-[#0a0a0c]/50">
                          <h3 className="text-[10px] font-bold text-[#8a8a96] uppercase tracking-wider mb-3">Technical details</h3>
                          <ul className="text-xs text-[#a1a1aa] space-y-1 list-disc list-inside">
                            {result.technicalDetails.map((d, i) => <li key={i}>{d}</li>)}
                          </ul>
                        </div>
                      )}

                      {/* Warnings */}
                      {result.warnings.length && (
                        <div className="p-4 rounded-xl border border-[#ffb300]/30 bg-[#ffb300]/10">
                          <h3 className="text-[10px] font-bold text-[#ffb300] uppercase tracking-wider mb-3">Warnings</h3>
                          <ul className="text-xs text-[#ffb300] space-y-1 list-disc list-inside">
                            {result.warnings.map((d, i) => <li key={i}>{d}</li>)}
                          </ul>
                        </div>
                      )}

                      {/* Errors */}
                      {result.errors.length && (
                        <div className="p-4 rounded-xl border border-[#ff4d4d]/30 bg-[#ff4d4d]/10">
                          <h3 className="text-[10px] font-bold text-[#ff4d4d] uppercase tracking-wider mb-3">Errors</h3>
                          <ul className="text-xs text-[#ff4d4d] space-y-1 list-disc list-inside">
                            {result.errors.map((d, i) => <li key={i}>{d}</li>)}
                          </ul>
                        </div>
                      )}

                      <div className="pt-3 border-t border-[#2a2a33]/50">
                        <Button variant="secondary" size="sm" onClick={saveToNotebook} className="w-full">
                          <Plus className="w-4 h-4 mr-2" /> Save to notebook
                        </Button>
                        <Button variant="ghost" size="sm" onClick={useOutputAsInput} className="w-full mt-2 text-[#00f2ff] border-[#00f2ff]/30 hover:bg-[#00f2ff]/10">
                          <Zap className="w-4 h-4 mr-2" /> Use output as next input
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <Maximize className="w-10 h-10 text-[#2a2a33] mb-4" />
                      <p className="text-[#8a8a96] text-sm">No result yet</p>
                      <p className="text-[11px] text-[#6b6b78] max-w-xs mt-1">
                        Select an operation from the middle panel to process your input.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : view === 'notebook' ? (
            <NotebookPage />
          ) : (
            <SettingsPage />
          )}
        </main>
      </div>

      {/* Competition banner */}
      {settings.competitionMode.enabled && (
        <div className="fixed bottom-4 left-4 right-4 p-3 rounded-xl border border-[#ff4d4d]/40 bg-[#ff4d4d]/10 z-40">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff4d4d]" />
            <span className="text-xs text-[#ff4d4d] font-medium">Competition mode is active — restricted tools are disabled.</span>
          </div>
        </div>
      )}
    </div>
  );
}

// -------- Notebook Page --------
function NotebookPage() {
  const [notebook, setNotebook] = useState<NotebookEntry[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<NotebookEntry> & { id: number } | null>(null);

  useEffect(() => {
    (async () => {
      const n = await getNotebook();
      setNotebook(n);
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (editing) {
      await updateNotebookEntry(draft as NotebookEntry);
    } else {
      await saveNotebookEntry(draft as any);
    }
    setEditing(null);
    setDraft(null);
    const n = await getNotebook();
    setNotebook(n);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#00f2ff]">Analysis Notebook</h1>
          <p className="text-[#8a8a96]">Save observations, results, and conclusions for your CTF challenges.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditing('new')}>New Entry</Button>
          <Button onClick={() => {
            const json = JSON.stringify(notebook, null, 2);
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = 'ctf-nexus-notebook.json'; a.click(); URL.revokeObjectURL(url);
          }}>Export JSON</Button>
        </div>
      </div>

      {editing === 'new' || draft ? (
        <div className="bg-[#111114] border border-[#2a2a33]/50 rounded-xl p-6 mb-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[#8a8a96]">Challenge name</label>
                <input className="input-field" defaultValue={draft?.title ?? ''} onChange={(e) => setDraft({ ...draft!, title: e.target.value } as any)} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[#8a8a96]">Category</label>
                <select className="input-field" defaultValue={draft?.category ?? 'misc'} onChange={(e) => setDraft({ ...draft!, category: e.target.value as any } as any)}>
                  {[...Object.entries(CATEGORIES)].map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8a8a96]">Description</label>
              <textarea className="input-field h-24" defaultValue={draft?.description ?? ''} onChange={(e) => setDraft({ ...draft!, description: e.target.value } as any)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[#8a8a96]">Observations</label>
                <textarea className="input-field h-32" defaultValue={draft?.observations ?? ''} onChange={(e) => setDraft({ ...draft!, observations: e.target.value } as any)} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-[#8a8a96]">Results</label>
                <textarea className="input-field h-32" defaultValue={draft?.results ?? ''} onChange={(e) => setDraft({ ...draft!, results: e.target.value } as any)} />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8a8a96]">Verification notes</label>
              <textarea className="input-field h-24" defaultValue={draft?.verificationNotes ?? ''} onChange={(e) => setDraft({ ...draft!, verificationNotes: e.target.value } as any)} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8a8a96]">Conclusion</label>
              <textarea className="input-field h-24" defaultValue={draft?.conclusion ?? ''} onChange={(e) => setDraft({ ...draft!, conclusion: e.target.value } as any)} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-[#8a8a96]">References</label>
              <textarea className="input-field h-16" defaultValue={draft?.references ?? ''} onChange={(e) => setDraft({ ...draft!, references: e.target.value } as any)} />
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="flex-1">Save entry</Button>
              <Button type="button" variant="ghost" onClick={() => { setEditing(null); setDraft(null); }}>Cancel</Button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="space-y-3">
        {notebook.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-[#2a2a33]/50 rounded-2xl bg-[#111114]/50">
            <Save className="w-12 h-12 text-[#2a2a33] mb-3" />
            <p className="text-[#8a8a96] text-sm">No notebook entries yet</p>
            <p className="text-[11px] text-[#6b6b78] mt-1">Save analysis results from the workspace to build your case file.</p>
          </div>
        ) : (
          notebook.map((entry) => (
            <div key={entry.id} className="bg-[#111114] border border-[#2a2a33]/50 rounded-xl p-4 hover:border-[#00f2ff]/30 transition">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-[#e6e6ea]">{entry.title}</h3>
                  <p className="text-xs text-[#8a8a96]">{`${entry.category} • ${new Date(entry.createdAt).toLocaleDateString()}`}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => { setDraft(entry); setEditing(String(entry.id)); }}><X className="w-4 h-4" /></Button>
                  <Button variant="danger" size="sm" onClick={() => { deleteNotebookEntry(entry.id); setNotebook(notebook.filter(n => n.id !== entry.id)); }}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
              {entry.description && <p className="text-sm text-[#a1a1aa] mb-2">{entry.description}</p>}
              {entry.results && (
                <div className="font-mono text-xs text-[#e6e6ea] whitespace-pre-wrap bg-[#0a0a0c]/50 p-3 rounded mb-2 max-h-48 overflow-y-auto border border-[#2a2a33]/50">{entry.results}</div>
              )}
              {entry.conclusion && <p className="text-sm text-[#e6e6ea]"><span className="text-[#8a8a96]">Conclusion:</span> {entry.conclusion}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// -------- Settings Page --------
function SettingsPage() {
  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-[#00f2ff] mb-6">Settings</h1>
      <div className="bg-[#111114] border border-[#2a2a33]/50 rounded-xl p-6">
        <h2 className="text-sm font-bold text-[#00f2ff] mb-4">Appearance</h2>
        <div className="flex items-center justify-between mb-6">
          <span className="text-sm">Dark theme</span>
          <Button variant="ghost" size="sm">Toggle</Button>
        </div>
        <h2 className="text-sm font-bold text-[#00f2ff] mb-4">Data</h2>
        <Button variant="danger" size="sm">Clear history</Button>
      </div>
    </div>
  );
}
