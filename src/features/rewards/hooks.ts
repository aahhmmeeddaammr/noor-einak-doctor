import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { rewardsApi, type RedemptionStatus } from './api';

export function useMyRedemptions(page: number, status?: RedemptionStatus, limit = 10) {
  return useQuery({
    queryKey: ['my-redemptions', page, status ?? 'all', limit],
    queryFn: () => rewardsApi.myRedemptions({ page, limit, status }),
    placeholderData: keepPreviousData,
  });
}
