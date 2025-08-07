import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export const useAutoRefresh = (queryKeys: string[], intervalMs: number = 30000) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const interval = setInterval(() => {
      queryKeys.forEach(queryKey => {
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      });
    }, intervalMs);

    return () => clearInterval(interval);
  }, [queryClient, queryKeys, intervalMs]);
};