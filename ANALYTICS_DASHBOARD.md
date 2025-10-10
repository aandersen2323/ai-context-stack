# 📊 Analytics Dashboard

## Overview

The AI Context Stack now includes a real-time analytics dashboard that visualizes your token savings, context usage, and learning patterns.

## Features

### 📈 Real-Time Metrics

- **Total Requests**: Track total API requests through the proxy
- **Tokens Saved**: See cumulative tokens saved through context injection
- **Average Reduction**: View your overall token reduction percentage
- **Context Hit Rate**: Monitor how often stored context is found and used
- **Patterns Learned**: Count of automatically discovered patterns

### 📊 Hourly Stats Chart

- Visualize token savings over the last 24 hours
- Interactive bar chart shows hourly trends
- Identify peak usage times and savings

### 🕐 Recent Requests Table

- View your last 10 requests in real-time
- See tokens saved per request
- Track which context items were used
- Monitor tags applied to each request

### 🔄 Auto-Refresh

Dashboard automatically refreshes every 5 seconds to show latest data.

## Accessing the Dashboard

### 1. Start the Token Proxy

```bash
cd token-proxy
npm start
```

### 2. Open Dashboard in Browser

```
http://localhost:8088/dashboard
```

## API Endpoints

### Dashboard Data API

Get raw dashboard statistics:

```bash
curl http://localhost:8088/api/dashboard
```

Response:
```json
{
  "totalRequests": 42,
  "totalTokensSaved": 35420,
  "totalTokensUsed": 12850,
  "averageReduction": 73,
  "contextHitRate": 95,
  "patternsLearned": 8,
  "recentRequests": [...],
  "hourlyStats": [...]
}
```

### Learning Stats API

View conversation learning patterns:

```bash
curl http://localhost:8088/stats
```

Response:
```json
{
  "learningEnabled": true,
  "patternsTracked": 15,
  "patterns": [
    {
      "text": "Use JWT authentication with Bearer token in all API requests",
      "count": 3,
      "tags": ["api", "context"],
      "stored": true
    }
  ]
}
```

## Understanding the Metrics

### Token Savings Calculation

```
Tokens Saved = Length of injected context / 4

This is a conservative estimate. Actual savings may be higher
due to Claude not needing to re-analyze or ask for this information.
```

### Average Reduction

```
Average Reduction = (Tokens Saved / (Tokens Used + Tokens Saved)) × 100

Example: If you saved 10,000 tokens and used 5,000 tokens total:
10,000 / (5,000 + 10,000) = 66.7% reduction
```

### Context Hit Rate

```
Context Hit Rate = (Requests with Context / Total Requests) × 100

Shows how often stored context is relevant to your conversations.
Higher is better - means you've stored useful, frequently-used context.
```

## Real-World Example

### Scenario: React E-Commerce Project

**Before AI Context Stack:**
- Every conversation: "Remember, this is a React e-commerce project using TypeScript, Stripe for payments, and follows Material-UI design patterns..."
- Cost: ~200 tokens per conversation just for context
- 50 conversations/week = 10,000 tokens wasted

**After AI Context Stack:**
- Context automatically injected
- Cost: 0 tokens (already stored)
- Dashboard shows: **10,000 tokens saved/week**
- Average reduction: **85%**
- Context hit rate: **92%** (found in 46 out of 50 conversations)

## Dashboard Screenshots

### Main Metrics
```
┌─────────────────┬─────────────────┬─────────────────┐
│ Total Requests  │  Tokens Saved   │ Avg. Reduction  │
│      127        │    105,420      │      84%        │
└─────────────────┴─────────────────┴─────────────────┘
```

### Hourly Chart
```
📊 Token Savings (Last 24 Hours)
▌  ▐█▌  ▐█▌     ▐█▌ ▐█▌
▌  ▐█▌  ▐█▌     ▐█▌ ▐█▌
▌▐█▐█▌▐█▐█▌  ▐█▐█▌▐█▐█▌
14h 15h 16h 17h 18h 19h 20h 21h
```

### Recent Requests
```
🕐 Recent Requests
────────────────────────────────────────────
12:34:22 PM   1,245 saved   3 items   context, react, api
12:31:15 PM     892 saved   2 items   context, docker
12:28:03 PM   1,567 saved   4 items   context, api, python
```

## Troubleshooting

### Dashboard Shows No Data

**Problem**: Dashboard loads but shows 0 for all metrics

**Solution**:
1. Make sure you're routing requests through the proxy
2. Check Claude Code is configured to use `http://localhost:8088`
3. Make at least one API request to populate data

### Dashboard Won't Load

**Problem**: Can't access `http://localhost:8088/dashboard`

**Solution**:
1. Verify token-proxy is running: `ps aux | grep node`
2. Check port 8088 isn't blocked: `netstat -tulpn | grep 8088`
3. Check proxy logs for errors: `cd token-proxy && npm start`

### Metrics Seem Inaccurate

**Problem**: Tokens saved seems too high/low

**Solution**:
- Token calculation is estimated (divides character count by 4)
- For exact counts, use Claude API's usage statistics
- Dashboard is best for trend analysis, not precise accounting

## Technical Details

### Data Storage

- **In-Memory**: Metrics stored in application memory
- **Limit**: Keeps last 1,000 requests
- **Persistence**: Cleared on proxy restart
- **Future**: Planned database persistence in v1.2

### Performance Impact

- **Memory**: ~1KB per request metric
- **CPU**: Negligible (simple aggregations)
- **Latency**: <1ms added to request processing

### Security

Dashboard runs on localhost only by default. To expose externally:

```typescript
// CAUTION: Only do this on trusted networks
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Dashboard accessible at http://YOUR_IP:${PORT}/dashboard`);
});
```

**Warning**: Dashboard contains information about your API usage patterns. Only expose on trusted networks.

## Roadmap

### v1.2 (Coming Soon)
- [ ] Persistent storage (SQLite)
- [ ] Export metrics to CSV
- [ ] Weekly/monthly reports
- [ ] Cost calculations ($USD based on token prices)

### v1.3 (Planned)
- [ ] Multi-project tracking
- [ ] Comparison charts (project A vs B)
- [ ] Slack/email notifications for milestones
- [ ] Custom date range filtering

### v2.0 (Future)
- [ ] Team dashboards (multi-user)
- [ ] API endpoint metrics
- [ ] Anomaly detection (unusual token usage)
- [ ] Recommendations engine

## Contributing

Have ideas for dashboard improvements? Open an issue or PR!

Particularly interested in:
- Better visualization libraries (Chart.js, D3.js)
- Mobile-responsive design
- Dark/light theme toggle
- Real-time WebSocket updates

---

**Need Help?** Create an issue at https://github.com/aandersen2323/ai-context-stack/issues
