import { supabase } from '../supabaseClient';
import type { Tables } from '../../types/database';
import {
  isPastSessionRole,
  normalizeAllCaps,
  type NewPastSessionInput,
  type PastSession,
  type PastSessionPerson,
} from '../../components/pastSessions';
import { removeUserFiles, requireUserId } from './files';
import { uploadSessionSummary } from './sessionSummaries';

function parsePeople(value: unknown): PastSessionPerson[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const { role, names } = item as Record<string, unknown>;
    return isPastSessionRole(role) && typeof names === 'string' && names.trim() ? [{ role, names }] : [];
  });
}

export function rowToUserPastSession(row: Tables<'user_past_sessions'>): PastSession {
  const [, month = '', day = ''] = row.session_date.split('-');
  return {
    id: row.id,
    title: normalizeAllCaps(row.title),
    series: row.series ? normalizeAllCaps(row.series) : undefined,
    date: `${day}/${month}`,
    people: parsePeople(row.people),
    custom: true,
  };
}

export async function getUserPastSessions(): Promise<PastSession[]> {
  const { data, error } = await supabase
    .from('user_past_sessions')
    .select('*')
    .order('session_date', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(rowToUserPastSession);
}

export async function createUserPastSession(input: NewPastSessionInput, summaryFile?: File): Promise<void> {
  const userId = await requireUserId();
  const people = input.people.map((p) => ({ role: p.role, names: p.names.trim() })).filter((p) => p.names.length > 0);

  const { data, error } = await supabase
    .from('user_past_sessions')
    .insert({
      user_id: userId,
      title: normalizeAllCaps(input.title.trim()),
      series: input.series?.trim() ? normalizeAllCaps(input.series.trim()) : null,
      session_date: input.date,
      people,
    })
    .select('id')
    .single();
  if (error) throw error;

  if (!summaryFile) return;
  try {
    await uploadSessionSummary(data.id, summaryFile);
  } catch (err) {
    await supabase.from('user_past_sessions').delete().eq('id', data.id);
    throw err;
  }
}

export async function deleteUserPastSession(id: string): Promise<void> {
  const { data: summaries } = await supabase.from('session_summaries').select('file_path').eq('session_id', id);
  const paths = (summaries ?? []).map((s) => s.file_path);

  const { error } = await supabase.from('user_past_sessions').delete().eq('id', id);
  if (error) throw error;

  if (paths.length > 0) {
    await supabase.from('session_summaries').delete().eq('session_id', id);
    await removeUserFiles(paths).catch(() => undefined);
  }
}
