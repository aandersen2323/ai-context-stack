import express, { Request, Response } from 'express';
import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '8088');
const ANTHROPIC_API_URL = 'https://api.anthropic.com';
const MEMORY_MCP_URL = process.env.MEMORY_MCP_URL || 'http://localhost:8015';

app.use(express.json({ limit: '50mb' }));

// Health check endpoint
app.get('/healthz', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'claude-token-proxy', timestamp: new Date().toISOString() });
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

    // Search for relevant context
    const contextItems = await searchMemory(tags);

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

    const responseData = await response.json();
    const duration = Date.now() - startTime;

    // Log usage stats
    if (response.ok && responseData.usage) {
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

    const data = await response.json();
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
  console.log(`\n💡 Configure Claude Code to use: http://localhost:${PORT}`);
});
