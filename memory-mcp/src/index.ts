import express, { Request, Response } from 'express';
import { spawn } from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '8015');
const MEMORY_FILE = process.env.MEMORY_FILE_PATH || path.join(process.cwd(), 'memory.json');

app.use(express.json({ limit: '10mb' }));

// In-memory storage (backed by file)
interface MemoryItem {
  handle: string;
  text: string;
  tags: string[];
  kind: string;
  timestamp: number;
  ttl?: number; // Time to live in days

  // Hierarchical context support
  layer?: string; // e.g., "root", "frontend", "frontend.components"
  parent?: string; // Handle of parent item
  children?: string[]; // Handles of child items
  relevanceScore?: number; // Calculated during search
}

let memory: MemoryItem[] = [];

// Load memory from file
function loadMemory() {
  try {
    if (fs.existsSync(MEMORY_FILE)) {
      const data = fs.readFileSync(MEMORY_FILE, 'utf-8');
      memory = JSON.parse(data);
      console.log(`✅ Loaded ${memory.length} items from ${MEMORY_FILE}`);
    } else {
      memory = [];
      console.log(`📝 No existing memory file, starting fresh`);
    }
  } catch (error) {
    console.error('Error loading memory:', error);
    memory = [];
  }
}

// Save memory to file
function saveMemory() {
  try {
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2));
  } catch (error) {
    console.error('Error saving memory:', error);
  }
}

// Clean expired items
function cleanExpired() {
  const now = Date.now();
  const originalLength = memory.length;

  memory = memory.filter(item => {
    if (!item.ttl) return true; // No TTL = keep forever
    const age = (now - item.timestamp) / (1000 * 60 * 60 * 24); // Days
    return age < item.ttl;
  });

  if (memory.length < originalLength) {
    console.log(`🧹 Cleaned ${originalLength - memory.length} expired items`);
    saveMemory();
  }
}

// Initialize
loadMemory();
setInterval(cleanExpired, 60 * 60 * 1000); // Clean every hour

// Health check
app.get('/healthz', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'enhanced-memory-mcp',
    items: memory.length,
    file: MEMORY_FILE
  });
});

// Pin (store) context
app.post('/tools/memory.pin', (req: Request, res: Response) => {
  try {
    const { text, tags = [], kind = 'pin', ttl, layer, parent } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'Missing text' });
    }

    const handle = `mem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const item: MemoryItem = {
      handle,
      text,
      tags: Array.isArray(tags) ? tags : [tags].filter(Boolean),
      kind,
      timestamp: Date.now(),
      ttl,
      layer,
      parent,
      children: []
    };

    // If parent specified, add this as child to parent
    if (parent) {
      const parentItem = memory.find(m => m.handle === parent);
      if (parentItem) {
        if (!parentItem.children) parentItem.children = [];
        parentItem.children.push(handle);
      }
    }

    memory.push(item);
    saveMemory();

    const layerInfo = layer ? ` [layer: ${layer}]` : '';
    console.log(`📌 Pinned: "${text.substring(0, 50)}..."${layerInfo} with tags [${item.tags.join(', ')}]`);

    res.json({ handle, success: true });
  } catch (error: any) {
    console.error('Pin error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Search context by tags
app.post('/tools/memory.search', (req: Request, res: Response) => {
  try {
    const { tags = [], kind } = req.body;

    const searchTags = Array.isArray(tags) ? tags : [tags].filter(Boolean);

    let results = memory.filter(item => {
      // Filter by kind if specified
      if (kind && item.kind !== kind) return false;

      // Match any tag
      if (searchTags.length === 0) return true;

      return searchTags.some(tag => item.tags.includes(tag));
    });

    // Sort by relevance (number of matching tags) and recency
    results.sort((a, b) => {
      const aMatches = searchTags.filter(tag => a.tags.includes(tag)).length;
      const bMatches = searchTags.filter(tag => b.tags.includes(tag)).length;

      if (aMatches !== bMatches) return bMatches - aMatches;
      return b.timestamp - a.timestamp;
    });

    console.log(`🔍 Search for tags [${searchTags.join(', ')}]: found ${results.length} items`);

    res.json(results);
  } catch (error: any) {
    console.error('Search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Hierarchical search - intelligently selects relevant layers
app.post('/tools/memory.search_hierarchical', (req: Request, res: Response) => {
  try {
    const { tags = [], keywords = [], kind, maxLayers = 5 } = req.body;

    const searchTags = Array.isArray(tags) ? tags : [tags].filter(Boolean);
    const searchKeywords = Array.isArray(keywords) ? keywords : [keywords].filter(Boolean);

    // Step 1: Find all potential items
    let candidates = memory.filter(item => {
      if (kind && item.kind !== kind) return false;
      if (searchTags.length === 0 && searchKeywords.length === 0) return true;

      // Match tags
      const tagMatch = searchTags.some(tag => item.tags.includes(tag));

      // Match keywords in text
      const keywordMatch = searchKeywords.length === 0 || searchKeywords.some(keyword =>
        item.text.toLowerCase().includes(keyword.toLowerCase())
      );

      return tagMatch || keywordMatch;
    });

    // Step 2: Calculate relevance scores
    candidates.forEach(item => {
      let score = 0;

      // Tag matching (2 points per match)
      const tagMatches = searchTags.filter(tag => item.tags.includes(tag)).length;
      score += tagMatches * 2;

      // Keyword matching (1 point per match)
      const keywordMatches = searchKeywords.filter(keyword =>
        item.text.toLowerCase().includes(keyword.toLowerCase())
      ).length;
      score += keywordMatches;

      // Root layer bonus (always relevant)
      if (item.layer === 'root') score += 5;

      // Recent items get small boost
      const ageInDays = (Date.now() - item.timestamp) / (1000 * 60 * 60 * 24);
      if (ageInDays < 7) score += 1;

      item.relevanceScore = score;
    });

    // Step 3: Sort by relevance
    candidates.sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));

    // Step 4: Select top layers and their parents
    const selected = new Set<string>();
    const results: MemoryItem[] = [];

    // Always include root items
    const rootItems = candidates.filter(item => item.layer === 'root');
    rootItems.forEach(item => {
      if (!selected.has(item.handle)) {
        selected.add(item.handle);
        results.push(item);
      }
    });

    // Add most relevant non-root items (up to maxLayers)
    const nonRootItems = candidates.filter(item => item.layer !== 'root');
    for (const item of nonRootItems) {
      if (results.length >= maxLayers) break;
      if (selected.has(item.handle)) continue;

      selected.add(item.handle);
      results.push(item);

      // Include parent chain
      let currentParent = item.parent;
      while (currentParent && !selected.has(currentParent)) {
        const parentItem = memory.find(m => m.handle === currentParent);
        if (parentItem) {
          selected.add(currentParent);
          results.push(parentItem);
          currentParent = parentItem.parent;
        } else {
          break;
        }
      }
    }

    console.log(`🔍 Hierarchical search: found ${results.length} items (${selected.size} unique layers)`);

    res.json(results);
  } catch (error: any) {
    console.error('Hierarchical search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get specific item by handle
app.post('/tools/memory.get', (req: Request, res: Response) => {
  try {
    const { handle } = req.body;

    if (!handle) {
      return res.status(400).json({ error: 'Missing handle' });
    }

    const item = memory.find(m => m.handle === handle);

    if (!item) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.json(item);
  } catch (error: any) {
    console.error('Get error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Unpin (delete) context
app.post('/tools/memory.unpin', (req: Request, res: Response) => {
  try {
    const { handle } = req.body;

    if (!handle) {
      return res.status(400).json({ error: 'Missing handle' });
    }

    const originalLength = memory.length;
    memory = memory.filter(m => m.handle !== handle);

    if (memory.length < originalLength) {
      saveMemory();
      console.log(`🗑️  Unpinned: ${handle}`);
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Not found' });
    }
  } catch (error: any) {
    console.error('Unpin error:', error);
    res.status(500).json({ error: error.message });
  }
});

// List all context (for debugging)
app.get('/tools/memory.list', (req: Request, res: Response) => {
  try {
    const { tag } = req.query;

    let results = memory;

    if (tag) {
      results = memory.filter(item => item.tags.includes(tag as string));
    }

    res.json({
      total: results.length,
      items: results.map(item => ({
        handle: item.handle,
        text: item.text.substring(0, 100) + (item.text.length > 100 ? '...' : ''),
        tags: item.tags,
        timestamp: new Date(item.timestamp).toISOString()
      }))
    });
  } catch (error: any) {
    console.error('List error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Clear all memory (dangerous!)
app.post('/tools/memory.clear', (req: Request, res: Response) => {
  try {
    const count = memory.length;
    memory = [];
    saveMemory();

    console.log(`⚠️  Cleared all ${count} memory items`);

    res.json({ success: true, cleared: count });
  } catch (error: any) {
    console.error('Clear error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🧠 Enhanced Memory MCP running on port ${PORT}`);
  console.log(`💾 Memory file: ${MEMORY_FILE}`);
  console.log(`📊 Current items: ${memory.length}`);
  console.log(`\n💡 API endpoints:`);
  console.log(`   POST /tools/memory.pin      - Store context`);
  console.log(`   POST /tools/memory.search   - Search by tags`);
  console.log(`   POST /tools/memory.get      - Get by handle`);
  console.log(`   POST /tools/memory.unpin    - Delete context`);
  console.log(`   GET  /tools/memory.list     - List all items`);
});
