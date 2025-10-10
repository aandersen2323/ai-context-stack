# 🧠 Conversation Learning

## Overview

The AI Context Stack now includes **intelligent conversation learning** that automatically detects repeated patterns in your conversations and stores them as context.

**Zero configuration required** - it just works!

---

## How It Works

```
┌─────────────────────────────────────────┐
│  You mention JWT auth in conversation   │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Proxy tracks: "JWT auth" (count: 1)   │
└──────────────┬──────────────────────────┘
               │
               │  (Later conversation)
               ▼
┌─────────────────────────────────────────┐
│  You mention JWT auth again             │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Proxy detects pattern (count: 2)      │
│  💡 Auto-stores to memory MCP           │
│  📋 Tagged with relevant keywords       │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Future conversations automatically     │
│  inject JWT auth context!               │
└─────────────────────────────────────────┘
```

---

## Features

### ✅ Automatic Pattern Detection

The proxy analyzes every conversation for:
- **Repeated phrases** (>50 characters)
- **Technical terms** mentioned multiple times
- **Configuration details** that appear in conversations
- **Project-specific patterns**

### ✅ Smart Storage Threshold

Patterns are automatically stored after **2nd occurrence**:
- First mention: Tracked, not stored
- Second mention: **Automatically stored** with tags
- Third+ mention: Already stored, no action needed

### ✅ Intelligent Tagging

Auto-detected tags based on conversation content:
- `react`, `vue`, `angular` - Frontend frameworks
- `python`, `javascript`, `typescript` - Programming languages
- `docker`, `kubernetes` - Infrastructure
- `api`, `config` - Architecture
- Plus: `learned` tag for all auto-stored patterns

### ✅ Zero Configuration

**It just works!** No setup needed:
- Enabled by default
- Runs in background
- No performance impact
- Completely automatic

---

## Examples

### Example 1: API Configuration

```
Conversation 1:
You: "How do I connect to the API?"
Claude: "Use https://api.example.com with JWT token"

Conversation 2:
You: "What's the API endpoint again?"
Claude: "https://api.example.com"

[Proxy] 💡 Pattern detected 2 times, auto-storing:
[Proxy]    "Use https://api.example.com with JWT token"
[Proxy]    Tags: api, config, context, learned

Conversation 3+:
✅ API config automatically injected!
```

### Example 2: Coding Standards

```
Conversation 1:
You: "Should I use camelCase or snake_case?"
Claude: "For this project, use camelCase for JavaScript"

Conversation 2:
You: "What naming convention again?"

[Proxy] 💡 Pattern detected 2 times, auto-storing:
[Proxy]    "For this project, use camelCase for JavaScript"
[Proxy]    Tags: standards, javascript, context, learned

Conversation 3+:
✅ Coding standards automatically injected!
```

### Example 3: Database Configuration

```
Multiple conversations mentioning:
"PostgreSQL on localhost:5432, database: dev_db"

[Proxy] 💡 Pattern detected 2 times, auto-storing:
[Proxy]    "PostgreSQL on localhost:5432, database: dev_db"
[Proxy]    Tags: database, postgresql, config, learned

Future:
✅ Database config automatically available!
```

---

## Monitoring Learning

### View Learning Stats

```bash
# Real-time stats
curl http://localhost:8088/stats | jq
```

**Output:**
```json
{
  "learningEnabled": true,
  "patternsTracked": 15,
  "patterns": [
    {
      "text": "Use https://api.example.com with JWT token in Authorization header",
      "count": 3,
      "tags": ["api", "config", "context", "learned"],
      "stored": true
    },
    {
      "text": "For this project, use camelCase for JavaScript functions",
      "count": 2,
      "tags": ["standards", "javascript", "context", "learned"],
      "stored": true
    },
    {
      "text": "PostgreSQL connection string for development environment",
      "count": 1,
      "tags": ["database", "config", "context"],
      "stored": false
    }
  ]
}
```

### Watch Live Learning

```bash
# Watch proxy logs
docker compose logs -f token-proxy

# Look for lines like:
[Learning] 💡 Pattern detected 2 times, auto-storing:
[Learning]    "Use React hooks instead of class components"
[Learning]    Tags: react, standards, javascript, learned
```

---

## Configuration

### Disable Learning (if needed)

```bash
# In .env file:
ENABLE_LEARNING=false

# Restart services:
docker compose restart
```

### Why You Might Disable It

- Privacy concerns (patterns stored locally)
- Testing/debugging
- You prefer manual context storage only

**Default:** Enabled (recommended)

---

## How It Saves You Tokens

### Without Conversation Learning

```
Session 1: Mention JWT auth (no context saved)
Session 2: Mention JWT auth again (no context saved)
Session 3: Mention JWT auth again (no context saved)
...
Session 10: Still no context saved

You manually store: "Use JWT auth"
Session 11+: Context finally available
```

### With Conversation Learning

```
Session 1: Mention JWT auth (tracked)
Session 2: Mention JWT auth again (AUTO-STORED!)
Session 3+: Context automatically injected!

9 sessions earlier than manual approach!
```

---

## Technical Details

### Pattern Detection Algorithm

1. **Extract text** from conversation messages
2. **Filter by length** (50-300 characters)
3. **Hash text** (MD5) for deduplication
4. **Track occurrences** with tags
5. **Auto-store at threshold** (2+ mentions)
6. **Log notification** for user awareness

### Storage Location

Patterns stored in Memory MCP at:
- **URL**: `http://localhost:8015`
- **File**: `./memory.json` (Docker volume)
- **Format**: Same as manually stored context
- **Tags**: Auto-detected + `learned`

### Performance Impact

- **Memory**: ~100 bytes per tracked pattern
- **CPU**: Negligible (<1ms per request)
- **Storage**: Text only, no API calls for tracking
- **API calls**: Only when storing (rare)

---

## FAQ

### Q: Will it store sensitive information?

**A:** It only stores patterns you mention repeatedly. If you mention API keys or passwords twice, it WILL store them. Best practice: Use environment variables for secrets, not hardcoded values.

### Q: Can I see what was auto-stored?

**A:** Yes! Use `./scripts/list-context.sh` and look for items with `learned` tag.

### Q: Can I delete auto-learned patterns?

**A:** Yes! They're stored like any other context:
```bash
# List contexts
./scripts/list-context.sh

# Delete by handle
curl -X POST http://localhost:8015/tools/memory.unpin \
  -H "Content-Type: application/json" \
  -d '{"handle": "mem_1234567890_abc"}'
```

### Q: Does it work across Docker restarts?

**A:** Pattern tracking is **in-memory** (resets on restart), but **stored patterns persist** in Memory MCP. This means:
- Track counts reset on restart
- Already-stored patterns remain available
- Patterns need 2 new mentions after restart to re-store (but they're already stored, so no impact)

### Q: Can I adjust the threshold?

**A:** Currently hardcoded to 2 occurrences. Future versions will support configuration.

---

## Benefits

✅ **No manual work** - learns automatically
✅ **Discovers context** you didn't think to store
✅ **Saves time** - no manual context management
✅ **Saves tokens** - context available sooner
✅ **Smart tagging** - automatically categorizes patterns
✅ **Zero overhead** - negligible performance impact

---

## Roadmap

- [ ] Configurable threshold (e.g., 3 occurrences instead of 2)
- [ ] Persist pattern tracking across restarts
- [ ] ML-based relevance scoring
- [ ] Suggest patterns before auto-storing (opt-in)
- [ ] Pattern decay (forget rarely-used patterns)
- [ ] Context compression for learned patterns

---

**🎉 Conversation learning is enabled by default. Start coding and watch it learn!**
