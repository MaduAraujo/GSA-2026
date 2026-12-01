import { supabase } from '../supabaseClient';
import { requireUserId } from './files';

export interface UserEvent {
  id: string;
  title: string;
  location: string;
  state?: string;
  date: string;
  startTime: string;
  endTime?: string;
}

export type UserEventInput = Omit<UserEvent, 'id'>;

export async function getUserEvents(): Promise<UserEvent[]> {
  const { data, error } = await supabase
    .from('user_events')
    .select('id, title, location, state, event_date, start_time, end_time')
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    location: r.location,
    state: r.state ?? undefined,
    date: r.event_date,
    startTime: r.start_time.slice(0, 5),
    endTime: r.end_time?.slice(0, 5),
  }));
}

export async function createUserEvent(input: UserEventInput): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase.from('user_events').insert({
    user_id: userId,
    title: input.title.trim(),
    location: input.location.trim(),
    state: input.state ?? null,
    event_date: input.date,
    start_time: input.startTime,
    end_time: input.endTime || null,
  });
  if (error) throw error;
}

export async function deleteUserEvent(id: string): Promise<void> {
  const { error } = await supabase.from('user_events').delete().eq('id', id);
  if (error) throw error;
}
