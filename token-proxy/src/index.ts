import express, { Request, Response } from 'express';
import fetch from 'node-fetch';
import dotenv from 'dotenv';
import crypto from 'crypto';
import { metricsStore, RequestMetric } from './metrics';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '8088');
const ANTHROPIC_API_URL = 'https://api.anthropic.com';
const MEMORY_MCP_URL = process.env.MEMORY_MCP_URL || 'http://localhost:8015';
const ENABLE_LEARNING = process.env.ENABLE_LEARNING !== 'false'; // On by default
const ENABLE_HIERARCHICAL = process.env.ENABLE_HIERARCHICAL === 'true'; // Off by default (v1.1 feature)

app.use(express.json({ limit: '50mb' }));

// Pattern tracking for conversation learning
interface Pattern {
  hash: string;
  text: string;
  count: number;
  tags: string[];
  firstSeen: number;
  lastSeen: number;
}

const patterns = new Map<string, Pattern>();

// Health check endpoint
app.get('/healthz', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'claude-token-proxy', timestamp: new Date().toISOString() });
});

// Learning stats endpoint
app.get('/stats', (req: Request, res: Response) => {
  const stats = {
    learningEnabled: ENABLE_LEARNING,
    patternsTracked: patterns.size,
    patterns: Array.from(patterns.values())
      .sort((a, b) => b.count - a.count)
      .map(p => ({
        text: p.text.substring(0, 100) + (p.text.length > 100 ? '...' : ''),
        count: p.count,
        tags: p.tags,
        stored: p.count >= 2
      }))
  };
  res.json(stats);
});

// Dashboard stats API endpoint
app.get('/api/dashboard', (req: Request, res: Response) => {
  const stats = metricsStore.getStats();
  res.json(stats);
});

// Dashboard UI endpoint
app.get('/dashboard', (req: Request, res: Response) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI Context Stack - Analytics Dashboard</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0a0e1a;
      color: #e0e6ed;
      padding: 20px;
    }
    .container { max-width: 1400px; margin: 0 auto; }
    h1 {
      font-size: 32px;
      margin-bottom: 8px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .subtitle { color: #8b95a5; margin-bottom: 32px; }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-bottom: 32px;
    }
    .metric-card {
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 12px;
      padding: 24px;
      backdrop-filter: blur(10px);
    }
    .metric-label {
      font-size: 14px;
      color: #8b95a5;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 8px;
    }
    .metric-value {
      font-size: 36px;
      font-weight: bold;
      line-height: 1;
    }
    .metric-value.savings { color: #4ade80; }
    .metric-value.reduction { color: #fbbf24; }
    .metric-value.hitrate { color: #60a5fa; }
    .metric-value.patterns { color: #a78bfa; }
    .chart-container {
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 12px;
      padding: 24px;
      margin-bottom: 32px;
    }
    .chart-title {
      font-size: 18px;
      font-weight: 600;
      margin-bottom: 16px;
    }
    .bar-chart {
      display: flex;
      align-items: flex-end;
      height: 200px;
      gap: 4px;
    }
    .bar {
      flex: 1;
      background: linear-gradient(180deg, #667eea 0%, #764ba2 100%);
      border-radius: 4px 4px 0 0;
      position: relative;
      transition: all 0.3s;
    }
    .bar:hover {
      opacity: 0.8;
      transform: scaleY(1.05);
    }
    .bar-label {
      position: absolute;
      bottom: -20px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 10px;
      color: #8b95a5;
      white-space: nowrap;
    }
    .recent-requests {
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 12px;
      padding: 24px;
    }
    .request-row {
      padding: 12px;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      display: grid;
      grid-template-columns: 180px 150px 120px 1fr;
      gap: 16px;
      font-size: 14px;
    }
    .request-row:last-child { border-bottom: none; }
    .request-row:hover { background: rgba(255,255,255,0.02); }
    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
    }
    .badge-success { background: rgba(74, 222, 128, 0.1); color: #4ade80; }
    .badge-info { background: rgba(96, 165, 250, 0.1); color: #60a5fa; }
    .badge-warning { background: rgba(251, 191, 36, 0.1); color: #fbbf24; }
    .loading {
      text-align: center;
      padding: 40px;
      color: #8b95a5;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🧠 AI Context Stack</h1>
    <div class="subtitle">Real-time token savings analytics</div>

    <div class="metrics-grid" id="metrics">
      <div class="loading">Loading dashboard data...</div>
    </div>

    <div class="chart-container" id="chartContainer" style="display:none;">
      <div class="chart-title">📊 Token Savings (Last 24 Hours)</div>
      <div class="bar-chart" id="barChart"></div>
    </div>

    <div class="recent-requests" id="recentContainer" style="display:none;">
      <div class="chart-title">🕐 Recent Requests</div>
      <div id="recentRequests"></div>
    </div>
  </div>

  <script>
    async function loadDashboard() {
      try {
        const response = await fetch('/api/dashboard');
        const data = await response.json();

        // Update metrics
        document.getElementById('metrics').innerHTML = \`
          <div class="metric-card">
            <div class="metric-label">Total Requests</div>
            <div class="metric-value">\${data.totalRequests.toLocaleString()}</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Tokens Saved</div>
            <div class="metric-value savings">\${data.totalTokensSaved.toLocaleString()}</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Avg. Reduction</div>
            <div class="metric-value reduction">\${data.averageReduction}%</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Context Hit Rate</div>
            <div class="metric-value hitrate">\${data.contextHitRate}%</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Patterns Learned</div>
            <div class="metric-value patterns">\${data.patternsLearned}</div>
          </div>
        \`;

        // Update hourly chart
        if (data.hourlyStats && data.hourlyStats.length > 0) {
          const maxSavings = Math.max(...data.hourlyStats.map(h => h.tokensSaved), 1);
          const chartHTML = data.hourlyStats.slice(-12).map(stat => {
            const height = (stat.tokensSaved / maxSavings) * 100;
            const hour = new Date(stat.hour * 60 * 60 * 1000).getHours();
            return \`<div class="bar" style="height: \${height}%">
              <div class="bar-label">\${hour}h</div>
            </div>\`;
          }).join('');

          document.getElementById('barChart').innerHTML = chartHTML;
          document.getElementById('chartContainer').style.display = 'block';
        }

        // Update recent requests
        if (data.recentRequests && data.recentRequests.length > 0) {
          const requestsHTML = data.recentRequests.slice(0, 10).map(req => {
            const time = new Date(req.timestamp).toLocaleTimeString();
            const tags = req.tagsUsed.slice(0, 3).join(', ');
            return \`<div class="request-row">
              <div>\${time}</div>
              <div><span class="badge badge-success">\${req.tokensInjected} saved</span></div>
              <div><span class="badge badge-info">\${req.contextItemsFound} items</span></div>
              <div style="color: #8b95a5;">\${tags}</div>
            </div>\`;
          }).join('');

          document.getElementById('recentRequests').innerHTML = requestsHTML;
          document.getElementById('recentContainer').style.display = 'block';
        }

      } catch (error) {
        console.error('Failed to load dashboard:', error);
        document.getElementById('metrics').innerHTML = \`
          <div class="loading">❌ Failed to load dashboard data</div>
        \`;
      }
    }

    // Load immediately and refresh every 5 seconds
    loadDashboard();
    setInterval(loadDashboard, 5000);
  </script>
</body>
</html>`);
});

// Memory MCP helper functions
async function searchMemory(tags: string[]): Promise<string[]> {
  try {
    const response = await fetch(`${MEMORY_MCP_URL}/tools/memory.search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags, kind: 'pin' })
    });

    if (!response.ok) {
      console.warn(`Memory search failed: ${response.status}`);
      return [];
    }

    const data: any = await response.json();

    // Extract text from results
    if (Array.isArray(data)) {
      return data.map((item: any) => item.text || item).filter(Boolean);
    }

    return [];
  } catch (error) {
    console.error('Memory MCP search error:', error);
    return [];
  }
}

// Hierarchical search - smarter context selection
async function searchMemoryHierarchical(tags: string[], messages: any[]): Promise<string[]> {
  try {
    // Extract keywords from conversation
    const keywords: string[] = [];
    messages.forEach((msg: any) => {
      if (typeof msg.content === 'string') {
        // Extract key technical terms (simple version)
        const words = msg.content.toLowerCase().match(/\b\w{4,}\b/g) || [];
        keywords.push(...words.slice(0, 10)); // Top 10 words
      }
    });

    const response = await fetch(`${MEMORY_MCP_URL}/tools/memory.search_hierarchical`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tags,
        keywords: [...new Set(keywords)].slice(0, 20), // Unique, max 20
        kind: 'pin',
        maxLayers: 5
      })
    });

    if (!response.ok) {
      console.warn(`Hierarchical search failed: ${response.status}, falling back to flat search`);
      return searchMemory(tags); // Fallback
    }

    const data: any = await response.json();

    if (Array.isArray(data)) {
      const results = data.map((item: any) => {
        const layerLabel = item.layer ? ` [${item.layer}]` : '';
        return `${item.text}${layerLabel}`;
      }).filter(Boolean);

      console.log(`[Hierarchical] Selected ${results.length} relevant layers`);
      return results;
    }

    return [];
  } catch (error) {
    console.error('Hierarchical search error:', error);
    return searchMemory(tags); // Fallback to flat search
  }
}

// Extract relevant tags from the conversation
function extractTags(messages: any[]): string[] {
  const tags = new Set<string>();

  // Always include 'context' tag
  tags.add('context');

  // Analyze messages for common patterns
  const allText = messages.map((m: any) => m.content).join(' ').toLowerCase();

  // Programming language detection
  if (allText.includes('python')) tags.add('python');
  if (allText.includes('javascript') || allText.includes('typescript') || allText.includes('node')) tags.add('javascript');
  if (allText.includes('react')) tags.add('react');
  if (allText.includes('docker')) tags.add('docker');
  if (allText.includes('api')) tags.add('api');

  // Project-specific
  if (allText.includes('project')) tags.add('project');
  if (allText.includes('architecture')) tags.add('architecture');
  if (allText.includes('standards') || allText.includes('guidelines')) tags.add('standards');

  return Array.from(tags);
}

// Conversation Learning: Detect repeated patterns
function hashText(text: string): string {
  return crypto.createHash('md5').update(text.toLowerCase().trim()).digest('hex');
}

async function storePattern(text: string, tags: string[]): Promise<void> {
  try {
    await fetch(`${MEMORY_MCP_URL}/tools/memory.pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        tags: [...tags, 'learned'],
        kind: 'pin'
      })
    });
  } catch (error) {
    console.error('[Learning] Failed to store pattern:', error);
  }
}

function analyzeAndLearn(messages: any[], tags: string[]): void {
  if (!ENABLE_LEARNING) return;

  // Extract significant text patterns (> 50 chars, likely contextual)
  const texts: string[] = [];

  messages.forEach((msg: any) => {
    if (typeof msg.content === 'string' && msg.content.length > 50) {
      // Split by sentences and look for patterns
      const sentences = msg.content.split(/[.!?]+/).map((s: string) => s.trim());
      sentences.forEach((sentence: string) => {
        if (sentence.length > 50 && sentence.length < 300) {
          texts.push(sentence);
        }
      });
    }
  });

  // Track patterns
  texts.forEach(text => {
    const hash = hashText(text);
    const now = Date.now();

    if (patterns.has(hash)) {
      const pattern = patterns.get(hash)!;
      pattern.count++;
      pattern.lastSeen = now;
      pattern.tags = [...new Set([...pattern.tags, ...tags])]; // Merge tags

      // Auto-store after 2nd occurrence
      if (pattern.count === 2) {
        console.log(`[Learning] 💡 Pattern detected ${pattern.count} times, auto-storing:`);
        console.log(`[Learning]    "${text.substring(0, 60)}..."`);
        console.log(`[Learning]    Tags: ${pattern.tags.join(', ')}`);
        storePattern(text, pattern.tags);
      } else if (pattern.count > 2) {
        console.log(`[Learning] 📈 Pattern seen ${pattern.count} times (already stored)`);
      }
    } else {
      // First occurrence - just track it
      patterns.set(hash, {
        hash,
        text,
        count: 1,
        tags,
        firstSeen: now,
        lastSeen: now
      });
    }
  });
}

// Main proxy endpoint for Claude API
app.post('/v1/messages', async (req: Request, res: Response) => {
  try {
    const startTime = Date.now();
    const originalBody = req.body;
    const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');

    if (!apiKey) {
      return res.status(401).json({ error: 'Missing API key' });
    }

    // Extract tags from conversation
    const tags = extractTags(originalBody.messages || []);

    console.log(`[Proxy] Searching memory with tags: ${tags.join(', ')}`);

    // Learn from conversation patterns
    analyzeAndLearn(originalBody.messages || [], tags);

    // Search for relevant context (hierarchical or flat)
    const contextItems = ENABLE_HIERARCHICAL
      ? await searchMemoryHierarchical(tags, originalBody.messages || [])
      : await searchMemory(tags);

    let tokensSaved = 0;
    let modifiedBody = { ...originalBody };

    // If we found context, inject it into the system message
    if (contextItems.length > 0) {
      const contextText = contextItems.join('\n\n');
      tokensSaved = Math.floor(contextText.length / 4); // Rough token estimate

      console.log(`[Proxy] Found ${contextItems.length} context items (~${tokensSaved} tokens)`);

      // Add context to system message or create one
      const systemContext = `<stored_context>\nThe following context has been retrieved from your memory:\n\n${contextText}\n</stored_context>\n\n`;

      if (originalBody.system) {
        modifiedBody.system = systemContext + originalBody.system;
      } else {
        modifiedBody.system = systemContext + 'You are Claude, a helpful AI assistant.';
      }
    } else {
      console.log('[Proxy] No stored context found, forwarding request as-is');
    }

    // Forward to actual Anthropic API
    const response = await fetch(`${ANTHROPIC_API_URL}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'anthropic-version': req.headers['anthropic-version'] as string || '2023-06-01',
        'x-api-key': apiKey as string
      },
      body: JSON.stringify(modifiedBody)
    });

    const responseData: any = await response.json();
    const duration = Date.now() - startTime;

    // Count patterns learned in this request
    let patternsLearned = 0;
    if (ENABLE_LEARNING) {
      const beforeSize = patterns.size;
      // Pattern detection happens in analyzeAndLearn which was called earlier
      // Count new patterns added (approximate)
      patternsLearned = Math.max(0, patterns.size - beforeSize);
    }

    // Track metrics for dashboard
    if (response.ok && responseData.usage) {
      const metric: RequestMetric = {
        timestamp: Date.now(),
        tagsUsed: tags,
        contextItemsFound: contextItems.length,
        tokensInjected: tokensSaved,
        inputTokens: responseData.usage.input_tokens || 0,
        outputTokens: responseData.usage.output_tokens || 0,
        duration,
        hierarchicalUsed: ENABLE_HIERARCHICAL,
        patternsLearned
      };

      metricsStore.addRequest(metric);

      console.log(`[Proxy] Request completed in ${duration}ms`);
      console.log(`[Proxy] Tokens used: ${responseData.usage.input_tokens} input, ${responseData.usage.output_tokens} output`);
      if (tokensSaved > 0) {
        console.log(`[Proxy] 🎉 Estimated tokens saved: ${tokensSaved} (context auto-injected)`);
      }
    }

    // Forward response
    res.status(response.status).json(responseData);

  } catch (error: any) {
    console.error('[Proxy] Error:', error.message);
    res.status(500).json({ error: 'Proxy error', details: error.message });
  }
});

// Proxy all other Anthropic API endpoints as-is
app.all('*', async (req: Request, res: Response) => {
  try {
    const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');

    if (!apiKey) {
      return res.status(401).json({ error: 'Missing API key' });
    }

    const url = `${ANTHROPIC_API_URL}${req.path}`;

    const response = await fetch(url, {
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        'anthropic-version': req.headers['anthropic-version'] as string || '2023-06-01',
        'x-api-key': apiKey as string
      },
      body: req.method !== 'GET' ? JSON.stringify(req.body) : undefined
    });

    const data: any = await response.json();
    res.status(response.status).json(data);

  } catch (error: any) {
    console.error('[Proxy] Passthrough error:', error.message);
    res.status(500).json({ error: 'Proxy error', details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Claude Token Proxy running on port ${PORT}`);
  console.log(`📊 Memory MCP: ${MEMORY_MCP_URL}`);
  console.log(`🔗 Anthropic API: ${ANTHROPIC_API_URL}`);
  console.log(`🧠 Conversation Learning: ${ENABLE_LEARNING ? 'Enabled' : 'Disabled'}`);
  console.log(`🎯 Hierarchical Context: ${ENABLE_HIERARCHICAL ? 'Enabled (v1.1)' : 'Disabled (coming soon)'}`);
  console.log(`\n💡 Configure Claude Code to use: http://localhost:${PORT}`);
  console.log(`📈 View learning stats: http://localhost:${PORT}/stats`);
  console.log(`📊 Analytics Dashboard: http://localhost:${PORT}/dashboard`);
});
