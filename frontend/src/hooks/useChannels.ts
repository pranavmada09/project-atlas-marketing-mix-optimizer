import { useQuery } from '@tanstack/react-query';
import { channelsService } from '@/services/channels.service';
import { QUERY_KEYS, QUERY_STALE_TIME } from '@/lib/constants';

export function useChannels(sortBy?: string) {
  return useQuery({
    queryKey: [...QUERY_KEYS.channels, sortBy ?? 'default'],
    queryFn: () => channelsService.getAll(sortBy),
    staleTime: QUERY_STALE_TIME.ANALYTICS,
  });
}

export function useChannelDetail(channelName: string) {
  return useQuery({
    queryKey: QUERY_KEYS.channelDetail(channelName),
    queryFn: () => channelsService.getByName(channelName),
    staleTime: QUERY_STALE_TIME.ANALYTICS,
    enabled: Boolean(channelName),
  });
}
