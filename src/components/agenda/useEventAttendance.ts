import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../app/AuthProvider';
import { SupabaseStorageService as Storage } from '../../services/supabaseStorage';
import type { UserEventInput } from '../../services/storage/eventAttendance';

const userEventsKey = (userId: string | null) => ['user', userId, 'userEvents'] as const;

export function useUserEvents() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: userEventsKey(userId),
    queryFn: () => Storage.getUserEvents(),
    enabled: !!userId,
  });
}

export function useCreateUserEvent() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UserEventInput) => Storage.createUserEvent(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userEventsKey(userId) }),
  });
}

export function useDeleteUserEvent() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => Storage.deleteUserEvent(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userEventsKey(userId) }),
  });
}
