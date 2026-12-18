import * as certificates from './storage/certificates';
import * as earnedBadges from './storage/earnedBadges';
import * as eventAttendance from './storage/eventAttendance';
import * as media from './storage/media';
import * as posts from './storage/posts';
import * as profile from './storage/profile';
import * as program from './storage/program';
import * as prompts from './storage/prompts';
import * as push from './storage/push';
import * as sessionSummaries from './storage/sessionSummaries';
import * as userPastSessions from './storage/userPastSessions';
import * as yearbook from './storage/yearbook';

export const SupabaseStorageService = {
  ...profile,
  ...certificates,
  ...prompts,
  ...posts,
  ...media,
  ...program,
  ...push,
  ...sessionSummaries,
  ...userPastSessions,
  ...earnedBadges,
  ...eventAttendance,
  ...yearbook,
  exportAllData: async () => (await import('./storage/backup')).exportAllData(),
  importAllData: async (json: string) => (await import('./storage/backup')).importAllData(json),
};
