export type InputType =
  | 'text'
  | 'base64'
  | 'base32'
  | 'base58'
  | 'hex'
  | 'binary'
  | 'ascii'
  | 'unicode'
  | 'url'
  | 'html'
  | 'xml'
  | 'json'
  | 'csv'
  | 'image'
  | 'audio'
  | 'pdf'
  | 'archive'
  | 'elf'
  | 'exe'
  | 'pcap'
  | 'source'
  | 'hash'
  | 'timestamp'
  | 'unknown';

export type CategoryId =
  | 'crypto'
  | 'image'
  | 'forensics'
  | 'audio'
  | 'web'
  | 'reverse'
  | 'network'
  | 'misc';

export interface DetectedFormat {
  type: InputType;
  mime?: string;
  confidence: number; // 0-100
  reason: string;
  alternatives: InputType[];
}

export interface FileInfo {
  name: string;
  size: number;
  type: string;
  lastModified: number;
  dataUrl?: string;
  arrayBuffer?: ArrayBuffer;
  magicBytes?: string;
}

export interface InputState {
  rawText: string;
  file: FileInfo | null;
  detected: DetectedFormat | null;
  history: AnalysisHistoryEntry[];
}

export interface AnalysisHistoryEntry {
  id: string;
  timestamp: number;
  inputPreview: string;
  category: CategoryId;
  toolId: string;
  output: string;
}

export interface NotebookEntry {
  id: number;
  title: string;
  category: CategoryId;
  description: string;
  inputInfo: FileInfo | null;
  inputText: string;
  operations: string[];
  observations: string;
  results: string;
  verificationNotes: string;
  references: string;
  conclusion: string;
  createdAt: number;
  updatedAt: number;
}

export interface ToolResult {
  success: boolean;
  output: string;
  explanation: string;
  technicalDetails: string[];
  warnings: string[];
  errors: string[];
  meta: Record<string, string>;
}

export interface ToolDefinition {
  id: string;
  name: string;
  category: CategoryId;
  priority: 'P1' | 'P2' | 'P3';
  supportedInputs: InputType[];
  requiredInput: string;
  expectedOutput: string;
  whenToUse: string;
  whenNotToUse: string;
  exampleInput: string;
  exampleOutput: string;
  explanationOfResults: string;
  integrationType: 'native' | 'api' | 'selfhosted' | 'embedded' | 'link';
  officialWebsite: string;
  offlineAvailable: boolean;
  limitations: string[];
  offlineOnly?: boolean;
  internetRequired?: boolean;
}

export interface CompetitionMode {
  enabled: boolean;
  disabledToolIds: string[];
  allowInternet: boolean;
}

export interface Theme {
  mode: 'dark' | 'light';
}

export interface AppSettings {
  theme: Theme;
  competitionMode: CompetitionMode;
}

export interface HexLine {
  offset: number;
  bytes: number[];
  hex: string;
  ascii: string;
}
