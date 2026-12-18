import { supabase } from '../supabaseClient';
import { requireUserId, SIGNED_URL_TTL_SECONDS, uploadUserFile, USER_FILES_BUCKET } from './files';

const YEARBOOK_FOLDER = 'anuario';
const YEARBOOK_FILE = 'anuario.pdf';

export interface Yearbook {
  url: string;
  updatedAt?: string;
}

export async function getYearbook(): Promise<Yearbook | null> {
  const userId = await requireUserId();
  const folder = `${userId}/${YEARBOOK_FOLDER}`;
  const { data: files, error: listError } = await supabase.storage
    .from(USER_FILES_BUCKET)
    .list(folder, { search: YEARBOOK_FILE });
  if (listError) throw listError;
  const file = files?.find((f) => f.name === YEARBOOK_FILE);
  if (!file) return null;

  const { data, error } = await supabase.storage
    .from(USER_FILES_BUCKET)
    .createSignedUrl(`${folder}/${YEARBOOK_FILE}`, SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  return { url: data.signedUrl, updatedAt: file.updated_at ?? undefined };
}

export async function uploadYearbook(file: File): Promise<void> {
  const userId = await requireUserId();
  await uploadUserFile(file, `${userId}/${YEARBOOK_FOLDER}/${YEARBOOK_FILE}`);
}
