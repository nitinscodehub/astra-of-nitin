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
  CircleStop,
  RotateCw,
  Type,
  Code,
  Terminal,
  ShieldAlert,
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
  clearHistory,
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

export default function App() {
  // --- UI state ---
  const [view, setView] = useState<'workspace' | 'notebook' | 'settings'>('workspace');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setThemeState] = useState<'dark' | 'light'>('dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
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
  const [processId, setProcessId] = useState<string | null>(null);
  const [extraParams, setExtraParams] = useState<Record<string, any>>({});

  // --- Persisted state ---
  const [settings, setSettingsState] = useState<AppSettings>({
    theme: { mode: 'dark' },
    competitionMode: { enabled: false, disabledToolIds: [], allowInternet: false },
  });

  const abortRef = useRef<AbortController | null>(null);

  // --- Theme ---
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.remove('light');
      root.classList.add('dark');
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
      if (file) {
        buffer = await file.arrayBuffer();
        name = file.name;
        mime = file.type;
        size = file.size;
        setArrayBuffer(buffer);
        setFileInfo({
          name,
          size,
          type: mime || 'application/octet-stream',
          lastModified: file.lastModified,
        });
      } else {
        setArrayBuffer(null);
        setFileInfo(null);
      }
      const det = detectInput(buffer, name, rawText);
      if (!cancelled) setDetected(det);
    })();
    return () => { cancelled = true; };
  }, [rawText, file]);

  // --- Compatible tools for detected input ---
  const compatibleTools = useMemo(() => {
    if (!detected) return [];
    const t = detected.type as InputType;
    if (settings.competitionMode.enabled) {
      return TOOLS.filter(
        (tool) =>
          (tool.supportedInputs.includes(t) ||
            tool.supportedInputs.includes('text')) &&
          !settings.competitionMode.disabledToolIds.includes(tool.id),
      );
    }
    return TOOLS.filter(
      (tool) =>
        tool.supportedInputs.includes(t) ||
        tool.supportedInputs.includes('text'),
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
    setFile(f);
    setRawText('');
    setResult(null);
    setActiveToolId(null);
    const url = URL.createObjectURL(f);
    setDataUrl(url);
    // preview for text-based files
    if (f.type.startsWith('text/') || f.name.endsWith('.json') || f.name.endsWith('.csv') || f.name.endsWith('.txt') || f.name.endsWith('.xml') || f.name.endsWith('.html') || f.name.endsWith('.js') || f.name.endsWith('.py')) {
      const reader = new FileReader();
      reader.onload = () => setRawText(reader.result as string);
      reader.readAsText(f);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) {
      setFile(f);
      setRawText('');
      setResult(null);
      setActiveToolId(null);
      const url = URL.createObjectURL(f);
      setDataUrl(url);
      if (f.type.startsWith('text/') || f.name.endsWith('.json') || f.name.endsWith('.csv') || f.name.endsWith('.txt') || f.name.endsWith('.xml') || f.name.endsWith('.html') || f.name.endsWith('.js') || f.name.endsWith('.py')) {
        const reader = new FileReader();
        reader.onload = () => setRawText(reader.result as string);
        reader.readAsText(f);
      }
    }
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
  };

  // --- Tool params UI ---
  const ToolParams = () => {
    const tool = activeToolId ? getToolById(activeToolId) : null;
    if (!tool) return null;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-2 py-2 border border-[#2a2a33] rounded-lg bg-[#16161b]">
          <Code className="w-4 h-4 text-[#00f2ff]" /> <span className="text-sm font-medium">{tool.name}</span>
        </div>
        {tool.id === 'caesar' && (
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#8a8a96] w-20">Shift</label>
            <input
              type="number"
              value={extraParams.shift ?? 0}
              onChange={(e) => setExtraParams({ ...extraParams, shift: Number(e.target.value) || 0 })}
              className="input-field w-20"
            />
          </div>
        )}
        {(tool.id === 'base-convert' || tool.id === 'number-convert') && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-[#8a8a96] block mb-1">From base</label>
              <input
                type="number"
                value={extraParams.fromBase ?? 10}
                onChange={(e) => setExtraParams({ ...extraParams, fromBase: Number(e.target.value) || 10 })}
                className="input-field"
              />
            </div>
            <div>
              <label className="text-xs text-[#8a8a96] block mb-1">To base</label>
              <input
                type="number"
                value={extraParams.toBase ?? 10}
                onChange={(e) => setExtraParams({ ...extraParams, toBase: Number(e.target.value) || 10 })}
                className="input-field"
              />
            </div>
          </div>
        )}
        {tool.id === 'jwt-inspect' && (
          <p className="text-xs text-[#8a8a96] border border-[#2a2a33]/50 p-3 rounded bg-[#16161b]">
            Paste a JWT (header.payload.signature). Signature is <strong>not verified</strong>.
          </p>
        )}
        {tool.id === 'checksum' && (
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#8a8a96] w-20">Algorithm</label>
            <select
              value={extraParams.hashAlgo ?? 'SHA-256'}
              onChange={(e) => setExtraParams({ ...extraParams, hashAlgo: e.target.value })}
              className="input-field"
            >
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-512">SHA-512</option>
              <option value="SHA-1">SHA-1</option>
            </select>
          </div>
        )}
        {tool.id === 'text-compare' && (
          <div>
            <label className="text-xs text-[#8a8a96] block mb-1">Compare against</label>
            <textarea
              value={extraParams.compareB ?? ''}
              onChange={(e) => setExtraParams({ ...extraParams, compareB: e.target.value })}
              className="input-field h-24"
              placeholder="Paste second text here..."
            />
          </div>
        )}
      </div>
    );
  };

  // --- Run tool ---
  const runTool = useCallback(
    (toolId: string) => {
      const tool = getToolById(toolId);
      if (!tool) return;
      if (settings.competitionMode.disabledToolIds.includes(toolId)) {
        setResult({
          success: false, output: '', explanation: '',
          technicalDetails: [], warnings: [],
          errors: [`Tool "${tool.name}" is disabled in competition mode.`], meta: {},
        });
        setActiveToolId(toolId);
        return;
      }
      setActiveToolId(toolId);
      setResult(null);
      setProcessing(true);
      const id = crypto.randomUUID();
      setProcessId(id);
      abortRef.current = new AbortController();

      const req: ProcessRequest = {
        id,
        toolId,
        inputText: rawText,
        inputBuffer: arrayBuffer,
        extra: extraParams,
      };

      getWorker().postMessage({ type: 'process', ...req });

      const handler = (e: MessageEvent) => {
        const msg = e.data as { id: string; success: boolean; output: string; explanation: string; technicalDetails: string[]; warnings: string[]; errors: string[]; meta: Record<string,string> };
        if (msg.id !== id) return;
        getWorker()?.removeEventListener('message', handler);
        setProcessing(false);
        setProcessId(null);
        setResult(msg);
        if (msg.success) {
          addHistoryEntry({
            inputPreview: (rawText || file?.name || '').slice(0, 80),
            category: tool.category,
            toolId,
            output: msg.output,
            timestamp: Date.now(),
          });
        }
      };
      getWorker().addEventListener('message', handler);

      // timeout guard
      setTimeout(() => {
        if (processId === id) {
          getWorker()?.removeEventListener('message', handler);
          setProcessing(false);
          setProcessId(null);
          setResult({ success: false, output: '', explanation: '', technicalDetails: [], warnings: [], errors: ['Processing timed out. Try a smaller input.'], meta: {} });
        }
      }, 30000);
    },
    [rawText, file, arrayBuffer, extraParams, settings.competitionMode],
  );

  // --- Notebook actions ---
  const saveToNotebook = useCallback(() => {
    const r = result;
    if (!r || !activeToolId) return;
    const entry: Omit<NotebookEntry, 'id'> = {
      title: `Analysis: ${getToolById(activeToolId)?.name ?? activeToolId}`,
      category: getToolById(activeToolId)?.category ?? 'misc',
      description: challengeNotes,
      inputInfo: fileInfo ? { ...fileInfo, dataUrl: dataUrl ?? undefined, arrayBuffer: arrayBuffer ?? undefined } : null,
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
    saveNotebookEntry(entry);
  }, [result, activeToolId, challengeNotes, fileInfo, dataUrl, arrayBuffer, rawText]);

  // --- Competition mode toggle ---
  const toggleCompetition = () => {
    const next = !settings.competitionMode.enabled;
    saveSettings({
      ...settings,
      competitionMode: { ...settings.competitionMode, enabled: next },
    }).then(() => {
      setSettingsState({ ...settings, competitionMode: { ...settings.competitionMode, enabled: next } });
    });
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setThemeState(next);
    saveSettings({ ...settings, theme: { mode: next } });
  };

  const iconForCategory: Record<CategoryId, React.ElementType> = {
    crypto: Type,
    image: Image,
    forensics: Microscope,
    audio: Mic,
    web: Globe,
    reverse: Layers,
    network: Wifi,
    misc: Terminal,
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-[#e6e6ea] transition-colors duration-300">
      {/* Topbar */}
      <header className="border-b border-[#2a2a33] bg-[#0a0a0c]/80 backdrop-blur sticky top-0 z-20">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setView('workspace')}>
            <img src="/logo.svg" alt="logo" className="w-8 h-8" />
            <span className="font-bold text-xl tracking-tighter text-[#00f2ff]">CTF NEXUS</span>
            <span className="font-semibold text-xs text-[#8a8a96] uppercase tracking-widest">PRO</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setView('notebook')}>
              <Save className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setView('settings')}>
              <Settings className="w-5 h-5" />
            </Button>
            <Button onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-4rem)]">
        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="w-72 border-r border-[#2a2a33] bg-[#111114] flex flex-col shrink-0">
            <div className="p-4">
              <h2 className="text-sm font-semibold text-[#00f2ff] uppercase tracking-wider mb-4">Categories</h2>
              <div className="space-y-1">
                <button
                  onClick={() => { setActiveCategory(null); setSearchQuery(''); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${!activeCategory ? 'bg-[#00f2ff]/10 text-[#00f2ff] border border-[#00f2ff]/30' : 'text-[#8a8a96] hover:bg-[#1a1a20]'}`}
                >
                  <LayoutDashboard className="w-4 h-4" /> All
                </button>
                {Object.entries(CATEGORIES).map(([key, cat]) => {
                  const Icon = iconForCategory[key as CategoryId];
                  return (
                    <button
                      key={key}
                      onClick={() => { setActiveCategory(key as CategoryId); setSearchQuery(''); }}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${activeCategory === key ? 'bg-[#00f2ff]/10 text-[#00f2ff] border border-[#00f2ff]/30' : 'text-[#8a8a96] hover:bg-[#1a1a20]'}`}
                    >
                      <Icon className="w-4 h-4" />
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="p-4 border-t border-[#2a2a33] mt-auto">
              <div className="flex items-center gap-2 mb-3">
                <ShieldAlert className="w-4 h-4 text-[#ff4d4d]" />
                <span className="text-xs font-medium">{settings.competitionMode.enabled ? 'COMPETITION MODE ON' : 'Competition Mode'}</span>
              </div>
              <Button variant={settings.competitionMode.enabled ? 'danger' : 'secondary'} size="sm" onClick={toggleCompetition} className="w-full">
                {settings.competitionMode.enabled ? 'Disable Competition Mode' : 'Enable Competition Mode'}
              </Button>
              <p className="text-xs text-[#8a8a96] mt-2">Disables organizer-restricted tools.</p>
            </div>
          </aside>
        )}

        {/* Main workspace */}
        <main className="flex-1 flex flex-col overflow-hidden relative">
          {view === 'workspace' ? (
            <>
              <div className="flex-1 overflow-hidden flex">
                {/* Left Panel - Input */}
                <div
                  className="w-1/3 border-r border-[#2a2a33] bg-[#111114] flex flex-col min-w-0"
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                >
                  <div className="p-4">
                    <h2 className="text-xs font-semibold text-[#8a8a96] uppercase tracking-wider mb-3">Input Workspace</h2>
                    <div className="space-y-3">
                      <div className="relative">
                        <input
                          type="file"
                          id="file-upload"
                          onChange={handleFileSelect}
                          className="sr-only"
                          accept=".png,.jpg,.jpeg,.bmp,.gif,.webp,.wav,.mp3,.flac,.pdf,.txt,.csv,.zip,.tar,.gz,.elf,.exe,.pcap,.pcapng,.html,.xml,.json,.js,.ts,.py"
                        />
                        <div className="flex items-center gap-2 border border-[#2a2a33] rounded-xl bg-[#0a0a0c]/50 px-3 py-2 cursor-pointer hover:border-[#00f2ff]/50 transition" onClick={() => document.getElementById('file-upload')?.click()}>
                          <FileText className="w-5 h-5 text-[#00f2ff]" />
                          <span className="text-sm">Choose file</span>
                        </div>
                        <p className="text-[10px] text-[#6b6b78] mt-1">PNG JPG WAV MP3 PDF TXT CSV ZIP ELF EXE PCAP HTML XML JSON</p>
                      </div>
                      <div className="relative group">
                        <textarea
                          value={rawText}
                          onChange={handleTextChange}
                          rows={8}
                          className="input-field h-48 font-mono text-xs resize-none"
                          placeholder="Paste text, hash, encoded string, or challenge description..."
                        />
                        <div className="absolute right-2 bottom-2 text-[10px] text-[#6b6b78]">{rawText.length} chars</div>
                      </div>
                      <textarea
                        value={challengeNotes}
                        onChange={(e) => setChallengeNotes(e.target.value)}
                        rows={3}
                        className="input-field font-mono text-xs resize-none"
                        placeholder="Challenge notes..."
                      />
                      <Button size="sm" onClick={clearInput} className="w-full mt-2 text-[#ff4d4d] hover:bg-[#ff4d4d]/10 border-[#ff4d4d]/30 focus:ring-[#ff4d4d]">
                        <RotateCw className="w-4 h-4 mr-2" /> Clear Input
                      </Button>
                    </div>
                  </div>
                  {/* File info / preview */}
                  {fileInfo || dataUrl ? (
                    <div className="p-4 border-t border-[#2a2a33] bg-[#0a0a0c]/30 flex-1 overflow-auto">
                      <h3 className="text-xs font-semibold text-[#8a8a96] mb-2">File / Preview</h3>
                      {dataUrl && (
                        <>
                          {dataUrl.startsWith('image/') ? (
                            <img src={dataUrl} alt="preview" className="max-w-full max-h-64 rounded border border-[#2a2a33] mb-2" />
                          ) : dataUrl.startsWith('audio/') ? (
                            <audio controls className="w-full mb-2" src={dataUrl} />
                          ) : null}
                          <div className="text-xs text-[#8a8a96] space-y-1">
                            <div className="flex justify-between"><span>Name</span><span className="text-[#e6e6ea]">{fileInfo?.name}</span></div>
                            <div className="flex justify-between"><span>Size</span><span className="text-[#e6e6ea]">{fileInfo?.size} bytes</span></div>
                            <div className="flex justify-between"><span>Type</span><span className="text-[#e6e6ea]">{fileInfo?.type}</span></div>
                            {arrayBuffer && (
                              <div className="flex justify-between"><span>Magic bytes</span><span className="text-[#e6e6ea] font-mono text-[10px]">{getMagicBytes(arrayBuffer)}</span></div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Middle Panel - Operations */}
                <div className="w-1/3 border-r border-[#2a2a33] bg-[#111114] flex flex-col min-w-0">
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xs font-semibold text-[#8a8a96] uppercase tracking-wider">Operations</h2>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="input-field w-32 text-xs"
                        placeholder="Search tools..."
                      />
                    </div>
                    {detected && (
                      <div className="mb-3 p-2 rounded border border-[#2a2a33]/50 bg-[#0a0a0c]/30">
                        <div className="flex items-center gap-2 mb-1">
                          <Info className="w-3 h-3 text-[#00f2ff]" />
                          <span className="text-xs font-medium">Detected: <span className="text-[#e6e6ea]">{detected.type}</span></span>
                        </div>
                        <p className="text-xs text-[#8a8a96]">{detected.reason}</p>
                        {detected.confidence < 100 && (
                          <p className="text-xs text-[#ffb300]">Confidence: {detected.confidence}% — heuristic, not guaranteed.</p>
                        )}
                      </div>
                    )}
                    <div className="flex gap-1 mb-3">
                      {['P1','P2','P3'].map((p) => (
                        <button
                          key={p}
                          onClick={() => { /* priority filter could be added */ }}
                          className={`px-2 py-1 rounded text-[10px] border transition ${activeCategory ? 'bg-transparent text-[#8a8a96] border-transparent' : 'bg-[#00f2ff]/10 text-[#00f2ff] border-[#00f2ff]/30'}`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {filteredTools.length === 0 ? (
                      <div className="text-center py-4 text-xs text-[#6b6b78]">
                        No compatible tools for this input.
                      </div>
                    ) : (
                      filteredTools.map((tool) => {
                        const isActive = activeToolId === tool.id;
                        return (
                          <button
                            key={tool.id}
                            onClick={() => runTool(tool.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left transition ${isActive
                              ? 'bg-[#00f2ff]/20 text-[#00f2ff] border border-[#00f2ff]/50'
                              : 'bg-[#16161b] text-[#a1a1aa] border border-[#2a2a33]/50 hover:bg-[#1a1a20] hover:text-[#e6e6ea]'}`}
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold uppercase mr-1">{tool.priority}</span>
                                <span className="font-medium">{tool.name}</span>
                              </div>
                              <p className="text-[11px] text-[#6b6b78] mt-0.5">{tool.whenToUse.slice(0, 70)}...</p>
                            </div>
                            <Play className={`w-3 h-3 ${isActive ? 'text-[#00f2ff]' : 'text-[#6b6b78]'}`} />
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div className="p-3 border-t border-[#2a2a33] bg-[#0a0a0c]/30">
                    <h4 className="text-[11px] font-semibold text-[#8a8a96] mb-2 uppercase">Tool settings</h4>
                    <ToolParams />
                    {activeToolId && (
                      <div className="mt-3">
                        <Button variant="primary" size="sm" onClick={() => runTool(activeToolId!)} disabled={processing} className="w-full">
                          {processing ? <CircleStop className="w-4 h-4 mr-2" /> : <Play className="w-4 h-4 mr-2" />} Process
                        </Button>
                        {processing && <p className="text-[11px] text-[#00f2ff] mt-2">Processing in background...</p>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Panel - Output */}
                <div className="w-1/3 bg-[#0a0a0c] flex flex-col min-w-0 relative">
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xs font-semibold text-[#8a8a96] uppercase tracking-wider">Output</h2>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => {
                          if (result?.output) {
                            navigator.clipboard.writeText(result.output);
                          }
                        }} title="Copy">
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => {
                          if (result?.output) {
                            const blob = new Blob([result.output], {type: 'text/plain'});
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a'); a.href = url; a.download = 'output.txt'; a.click(); URL.revokeObjectURL(url);
                          }
                        }} title="Export">
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {processing ? (
                      <div className="flex flex-col items-center justify-center h-64">
                        <div className="w-12 h-12 border-4 border-[#00f2ff]/30 border-t-[#00f2ff] rounded-full animate-[spin_1s_linear_infinite] mb-3"></div>
                        <p className="text-[#00f2ff] text-sm">Processing...</p>
                      </div>
                    ) : result ? (
                      <div className="space-y-4">
                        <div className="p-3 rounded border border-[#2a2a33] bg-[#111114]">
                          <h3 className="text-xs font-semibold text-[#00f2ff] mb-1">Result</h3>
                          <div className="font-mono text-xs text-[#e6e6ea] whitespace-pre-wrap break-words max-h-96 overflow-y-auto">{result.output}</div>
                        </div>
                        <div className="p-3 rounded border border-[#2a2a33] bg-[#16161b]">
                          <h3 className="text-xs font-semibold text-[#00f2ff] mb-1">Explanation</h3>
                          <p className="text-sm text-[#a1a1aa]">{result.explanation || '(no explanation)'}</p>
                        </div>
                        {result.technicalDetails.length && (
                          <div className="p-3 rounded border border-[#2a2a33]/50 bg-[#0a0a0c]/50">
                            <h3 className="text-xs font-semibold text-[#8a8a96] mb-1">Technical details</h3>
                            <ul className="text-xs text-[#a1a1aa] space-y-1 list-disc list-inside">
                              {result.technicalDetails.map((d, i) => <li key={i}>{d}</li>)}
                            </ul>
                          </div>
                        )}
                        {result.warnings.length && (
                          <div className="p-3 rounded border border-[#ffb300]/30 bg-[#ffb300]/10">
                            <h3 className="text-xs font-semibold text-[#ffb300] mb-1">Warnings</h3>
                            <ul className="text-xs text-[#ffb300] space-y-1 list-disc list-inside">
                              {result.warnings.map((d, i) => <li key={i}>{d}</li>)}
                            </ul>
                          </div>
                        )}
                        {result.errors.length && (
                          <div className="p-3 rounded border border-[#ff4d4d]/30 bg-[#ff4d4d]/10">
                            <h3 className="text-xs font-semibold text-[#ff4d4d] mb-1">Errors</h3>
                            <ul className="text-xs text-[#ff4d4d] space-y-1 list-disc list-inside">
                              {result.errors.map((d, i) => <li key={i}>{d}</li>)}
                            </ul>
                          </div>
                        )}
                        <div className="pt-2 border-t border-[#2a2a33]/50">
                          <Button variant="secondary" size="sm" onClick={saveToNotebook} className="w-full">
                            <Plus className="w-4 h-4 mr-2" /> Save to Notebook
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-64 text-[#6b6b78]">
                        <Code className="w-10 h-10 opacity-30 mb-3" />
                        <p className="text-sm">Select an operation to see output</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : view === 'notebook' ? (
            <NotebookPage />
          ) : (
            <SettingsPage />
          )}
        </main>
      </div>

      {/* Competition mode notice banner */}
      {settings.competitionMode.enabled && (
        <div className="fixed bottom-4 left-4 right-4 p-3 rounded-lg border border-[#ff4d4d]/50 bg-[#ff4d4d]/10 z-30">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#ff4d4d]" />
            <span className="text-xs text-[#ff4d4d]">Competition mode is active — restricted tools are disabled. Ensure organizer permission before use.</span>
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
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#00f2ff]">Analysis Notebook</h1>
          <p className="text-[#8a8a96]">Local notes, observations, and conclusions for your CTF challenges.</p>
        </div>
        <Button onClick={() => setEditing('new')}>New Entry</Button>
        <Button variant="secondary" onClick={() => {
          const json = JSON.stringify(notebook, null, 2);
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a'); a.href = url; a.download = 'ctf-nexus-notebook.json'; a.click(); URL.revokeObjectURL(url);
        }}>Export JSON</Button>
      </div>

      {editing === 'new' || draft ? (
        <div className="bg-[#111114] border border-[#2a2a33] rounded-xl p-6 mb-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col">
                <label className="text-xs text-[#8a8a96] mb-1">Challenge name</label>
                <input className="input-field" defaultValue={draft?.title ?? ''} onChange={(e) => setDraft({ ...draft!, title: e.target.value } as any)} />
              </div>
              <div className="flex flex-col">
                <label className="text-xs text-[#8a8a96] mb-1">Category</label>
                <select className="input-field" defaultValue={draft?.category ?? 'misc'} onChange={(e) => setDraft({ ...draft!, category: e.target.value as any } as any)}>
                  {[...Object.entries(CATEGORIES)].map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-[#8a8a96] mb-1">Description</label>
              <textarea className="input-field h-24" defaultValue={draft?.description ?? ''} onChange={(e) => setDraft({ ...draft!, description: e.target.value } as any)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col">
                <label className="text-xs text-[#8a8a96] mb-1">Observations</label>
                <textarea className="input-field h-32" defaultValue={draft?.observations ?? ''} onChange={(e) => setDraft({ ...draft!, observations: e.target.value } as any)} />
              </div>
              <div className="flex flex-col">
                <label className="text-xs text-[#8a8a96] mb-1">Results</label>
                <textarea className="input-field h-32" defaultValue={draft?.results ?? ''} onChange={(e) => setDraft({ ...draft!, results: e.target.value } as any)} />
              </div>
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-[#8a8a96] mb-1">Verification notes</label>
              <textarea className="input-field h-24" defaultValue={draft?.verificationNotes ?? ''} onChange={(e) => setDraft({ ...draft!, verificationNotes: e.target.value } as any)} />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-[#8a8a96] mb-1">Conclusion</label>
              <textarea className="input-field h-24" defaultValue={draft?.conclusion ?? ''} onChange={(e) => setDraft({ ...draft!, conclusion: e.target.value } as any)} />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-[#8a8a96] mb-1">References</label>
              <textarea className="input-field h-16" defaultValue={draft?.references ?? ''} onChange={(e) => setDraft({ ...draft!, references: e.target.value } as any)} />
            </div>
            <Button type="submit" className="w-auto">Save Entry</Button>
            <Button type="button" variant="ghost" onClick={() => { setEditing(null); setDraft(null); }}>Cancel</Button>
          </form>
        </div>
      ) : null}

      <div className="space-y-3">
        {notebook.length === 0 ? (
          <p className="text-[#6b6b78] text-center py-8">No notebook entries yet. Save analysis results from the workspace.</p>
        ) : (
          notebook.map((entry) => (
            <div key={entry.id} className="bg-[#111114] border border-[#2a2a33] rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-[#e6e6ea]">{entry.title}</h3>
                  <p className="text-xs text-[#8a8a96]">{CATEGORIES[entry.category].label} • {new Date(entry.createdAt).toLocaleString()}</p>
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
              {entry.conclusion && <p className="text-sm text-[#e6e6ea]"><strong>Conclusion:</strong> {entry.conclusion}</p>}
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
      <div className="bg-[#111114] border border-[#2a2a33] rounded-xl p-6">
        <h2 className="text-sm font-semibold text-[#00f2ff] mb-4">Appearance</h2>
        <div className="flex items-center justify-between mb-6">
          <span className="text-sm">Dark theme</span>
          <Button variant="ghost" size="sm">Toggle</Button>
        </div>
        <h2 className="text-sm font-semibold text-[#00f2ff] mb-4">Data</h2>
        <Button variant="danger" size="sm" onClick={async () => { await clearHistory(); alert('History cleared'); }}>Clear History</Button>
      </div>
    </div>
  );
}
