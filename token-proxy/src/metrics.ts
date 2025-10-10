/**
 * Metrics tracking for AI Context Stack analytics dashboard
 */

export interface RequestMetric {
  timestamp: number;
  tagsUsed: string[];
  contextItemsFound: number;
  tokensInjected: number;
  inputTokens: number;
  outputTokens: number;
  duration: number;
  hierarchicalUsed: boolean;
  patternsLearned: number;
}

export interface DashboardStats {
  totalRequests: number;
  totalTokensSaved: number;
  totalTokensUsed: number;
  averageReduction: number;
  contextHitRate: number;
  patternsLearned: number;
  recentRequests: RequestMetric[];
  hourlyStats: {
    hour: number;
    requests: number;
    tokensSaved: number;
  }[];
}

class MetricsStore {
  private requests: RequestMetric[] = [];
  private maxRequests = 1000; // Keep last 1000 requests

  addRequest(metric: RequestMetric): void {
    this.requests.push(metric);

    // Keep only most recent requests
    if (this.requests.length > this.maxRequests) {
      this.requests = this.requests.slice(-this.maxRequests);
    }
  }

  getStats(): DashboardStats {
    const now = Date.now();
    const last24h = this.requests.filter(r => now - r.timestamp < 24 * 60 * 60 * 1000);

    const totalRequests = this.requests.length;
    const totalTokensSaved = this.requests.reduce((sum, r) => sum + r.tokensInjected, 0);
    const totalTokensUsed = this.requests.reduce((sum, r) => sum + r.inputTokens + r.outputTokens, 0);
    const requestsWithContext = this.requests.filter(r => r.contextItemsFound > 0).length;

    // Calculate hourly stats for last 24h
    const hourlyMap = new Map<number, { requests: number; tokensSaved: number }>();
    last24h.forEach(r => {
      const hour = Math.floor(r.timestamp / (60 * 60 * 1000));
      const existing = hourlyMap.get(hour) || { requests: 0, tokensSaved: 0 };
      hourlyMap.set(hour, {
        requests: existing.requests + 1,
        tokensSaved: existing.tokensSaved + r.tokensInjected
      });
    });

    const hourlyStats = Array.from(hourlyMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([hour, data]) => ({ hour, ...data }));

    // Calculate pattern learning count
    const patternsLearned = this.requests.reduce((sum, r) => sum + r.patternsLearned, 0);

    return {
      totalRequests,
      totalTokensSaved,
      totalTokensUsed,
      averageReduction: totalTokensUsed > 0
        ? Math.round((totalTokensSaved / (totalTokensUsed + totalTokensSaved)) * 100)
        : 0,
      contextHitRate: totalRequests > 0
        ? Math.round((requestsWithContext / totalRequests) * 100)
        : 0,
      patternsLearned,
      recentRequests: this.requests.slice(-50).reverse(),
      hourlyStats: hourlyStats.slice(-24) // Last 24 hours
    };
  }

  getRecentRequests(limit: number = 20): RequestMetric[] {
    return this.requests.slice(-limit).reverse();
  }
}

export const metricsStore = new MetricsStore();
