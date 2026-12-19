import React from 'react';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { Award, Wallet, History, Coins, Medal, Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function GamificationPage() {
    const statsQuery = useQuery({
        queryKey: ['gamification-stats'],
        queryFn: () => apiClient.get('/gamification/stats')
    });

    const transactionsQuery = useInfiniteQuery({
        queryKey: ['gamification-transactions'],
        queryFn: ({ pageParam = 1 }) => apiClient.get(`/gamification/transactions?page=${pageParam}&limit=10`),
        initialPageParam: 1,
        getNextPageParam: (lastPage: any) => {
            const data = lastPage.data || lastPage;
            return data?.hasMore ? data.page + 1 : undefined;
        }
    });

    const stats = statsQuery.data?.data;
    const transactions = transactionsQuery.data?.pages.flatMap((page: any) => page.data?.items || page.items || []) || [];

    if (statsQuery.isLoading) {
        return (
            <div className="flex justify-center py-20">
                <div className="animate-spin h-8 w-8 border-4 border-pharco-blue border-t-transparent rounded-full" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl dark:bg-indigo-500/10 dark:text-indigo-400">
                    <Award size={24} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Points & Rewards</h1>
                    <p className="text-sm text-slate-500 font-medium dark:text-slate-400">Track your earned points and view your current level.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                <div className="border-none shadow-md bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-xl">
                    <div className="p-6">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-indigo-100 font-medium text-sm">Available Balance</p>
                                <h3 className="text-4xl font-bold mt-2">{stats?.currentPoints?.toLocaleString() || 0}</h3>
                            </div>
                            <div className="p-3 bg-white/20 rounded-xl">
                                <Wallet size={24} className="text-white" />
                            </div>
                        </div>
                        <p className="text-indigo-100 text-sm mt-6 flex items-center gap-1.5">
                            <Star size={16} /> Lifetime: {stats?.totalPoints?.toLocaleString() || 0} points
                        </p>
                    </div>
                </div>

                <div className="border border-slate-200 shadow-sm rounded-xl bg-white dark:border-slate-800 dark:bg-slate-900">
                    <div className="p-6 flex flex-col justify-center h-full">
                        <div className="flex items-center gap-4">
                            <div className="h-16 w-16 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center dark:bg-amber-500/20">
                                <Medal size={32} />
                            </div>
                            <div>
                                <p className="text-sm text-slate-500 font-medium dark:text-slate-400">Current Level</p>
                                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats?.currentLevel?.name || 'Beginner'}</h3>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border border-slate-200 shadow-sm rounded-xl bg-white dark:border-slate-800 dark:bg-slate-900">
                    <div className="p-6">
                        <p className="text-sm text-slate-500 font-medium mb-2 dark:text-slate-400">Next Level Progress</p>
                        {stats?.nextLevel ? (
                            <>
                                <div className="flex justify-between text-sm font-bold text-slate-700 mb-2 dark:text-slate-200">
                                    <span>{stats.totalPoints || 0}</span>
                                    <span>{stats.nextLevel.pointsRequired} pts</span>
                                </div>
                                <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden dark:bg-slate-800">
                                    <div 
                                        className="h-full bg-indigo-500 rounded-full" 
                                        style={{ width: `${Math.min(100, ((stats.totalPoints || 0) / stats.nextLevel.pointsRequired) * 100)}%` }} 
                                    />
                                </div>
                                <p className="text-xs text-slate-500 font-medium mt-3 text-center dark:text-slate-400">
                                    {stats.nextLevel.pointsRequired - (stats.totalPoints || 0)} points to {stats.nextLevel.name}
                                </p>
                            </>
                        ) : (
                            <div className="flex items-center justify-center h-full text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                Maximum Level Reached!
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="border border-slate-200 shadow-sm rounded-xl bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                        <History size={18} className="text-slate-500 dark:text-slate-400" />
                        Points History
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Recent transactions and points earned.</p>
                </div>
                <div className="p-0 overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-800 dark:text-slate-400">
                            <tr>
                                <th className="px-6 py-3 font-semibold">Action</th>
                                <th className="px-6 py-3 font-semibold text-right">Points</th>
                                <th className="px-6 py-3 font-semibold text-right">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {transactions.length > 0 ? transactions.map((t: any) => (
                                <tr key={t._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                                    <td className="px-6 py-4 font-medium text-slate-900 dark:text-slate-100">
                                        {t.reason || (t.type === 'earned' ? 'Points Earned' : 'Points Redeemed')}
                                    </td>
                                    <td className={`px-6 py-4 text-right font-bold ${t.type === 'earned' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                                        {t.type === 'earned' ? '+' : '-'}{t.points}
                                    </td>
                                    <td className="px-6 py-4 text-right text-slate-500 dark:text-slate-400">
                                        {new Date(t.createdAt).toLocaleDateString()} {new Date(t.createdAt).toLocaleTimeString()}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={3} className="px-6 py-8 text-center text-slate-500 dark:text-slate-400">
                                        No transactions found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    {transactionsQuery.hasNextPage && (
                        <div className="flex justify-center p-6 border-t border-slate-100 dark:border-slate-800">
                            <Button 
                                variant="outline" 
                                onClick={() => transactionsQuery.fetchNextPage()}
                                disabled={transactionsQuery.isFetchingNextPage}
                            >
                                {transactionsQuery.isFetchingNextPage ? 'Loading...' : 'Load More Transactions'}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
