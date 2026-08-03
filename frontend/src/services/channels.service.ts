import apiClient from './api';
import type { ChannelsResponse, ChannelDetail } from '@/types';

export const channelsService = {
  /** GET /api/channels — all 10 channels with full metrics */
  getAll: async (sortBy?: string): Promise<ChannelsResponse> => {
    const { data } = await apiClient.get<ChannelsResponse>('/api/channels', {
      params: sortBy ? { sort_by: sortBy } : undefined,
    });
    return data;
  },

  /** GET /api/channels/{channel_name} — single channel with monthly trend */
  getByName: async (channelName: string): Promise<ChannelDetail> => {
    const { data } = await apiClient.get<ChannelDetail>(
      `/api/channels/${encodeURIComponent(channelName)}`,
    );
    return data;
  },
};
