import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../app/AuthProvider';
import { SupabaseStorageService as Storage } from '../../services/supabaseStorage';

const yearbookKey = (userId: string | null) => ['user', userId, 'yearbook'] as const;

export function useYearbook() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: yearbookKey(userId),
    queryFn: () => Storage.getYearbook(),
    enabled: !!userId,
  });
}

export function useUploadYearbook() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => Storage.uploadYearbook(file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: yearbookKey(userId) }),
  });
}
