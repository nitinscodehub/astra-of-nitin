import { openDB, type IDBPDatabase } from 'idb';
import type { NotebookEntry, AppSettings, AnalysisHistoryEntry } from '@/types';

const DB_NAME = 'ctf-nexus-pro';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

export function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('notebook', { keyPath: 'id', autoIncrement: true });
        db.createObjectStore('settings', { keyPath: 'id' });
        db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
      },
    });
  }
  return dbPromise;
}

export async function getNotebook(): Promise<NotebookEntry[]> {
  const db = await getDB();
  return db.getAll('notebook');
}

export async function saveNotebookEntry(entry: Omit<NotebookEntry, 'id'>): Promise<number> {
  const db = await getDB();
  const id = await db.add('notebook', { ...entry, createdAt: Date.now(), updatedAt: Date.now() });
  return id as number;
}

export async function updateNotebookEntry(entry: NotebookEntry): Promise<void> {
  const db = await getDB();
  await db.put('notebook', { ...entry, updatedAt: Date.now() });
}

export async function deleteNotebookEntry(id: number): Promise<void> {
  const db = await getDB();
  await db.delete('notebook', id);
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDB();
  const s = await db.get('settings', 1);
  if (s) return s.settings;
  return {
    theme: { mode: 'dark' },
    competitionMode: { enabled: false, disabledToolIds: [], allowInternet: false },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { id: 1, settings });
}

export async function addHistoryEntry(entry: Omit<AnalysisHistoryEntry, 'id'>): Promise<void> {
  const db = await getDB();
  await db.add('history', { ...entry, timestamp: Date.now() });
}

export async function getHistory(): Promise<AnalysisHistoryEntry[]> {
  const db = await getDB();
  const all = await db.getAll('history');
  return all.sort((a, b) => b.timestamp - a.timestamp).slice(0, 50);
}

export async function clearHistory(): Promise<void> {
  const db = await getDB();
  await db.clear('history');
}
