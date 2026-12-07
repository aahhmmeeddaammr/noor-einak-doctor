import apiClient from '@/lib/api-client';

export type RedemptionStatus = 'pending' | 'consumed';

export interface RedemptionItem {
  _id: string;
  serialNumber?: string;
  pointsSpent: number;
  status: RedemptionStatus;
  qrCodeDataUrl?: string;
  verificationUrl?: string;
  consumedAt?: string;
  createdAt: string;
  rewardId?: {
    _id: string;
    name: string;
    description?: string;
    imageUrl?: string;
    partnerId?: { name: string; logoUrl?: string };
  } | null;
}

export interface RedemptionHistoryResponse {
  data: RedemptionItem[];
  meta: { page: number; limit: number; total: number; pages: number };
  summary: { total: number; pending: number; consumed: number; pointsSpent: number };
}

export const rewardsApi = {
  myRedemptions: (params: { page: number; limit: number; status?: RedemptionStatus }) =>
    apiClient.get('/rewards/my-redemptions', { params }) as Promise<RedemptionHistoryResponse>,
};
