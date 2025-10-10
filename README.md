# AI Context Stack

A demonstration project showing integration between AI context management, memory MCP servers, and Anthropic API proxy.

## Overview

This project demonstrates:
- **Memory MCP Integration**: Pin and retrieve context for AI conversations
- **Anthropic API Proxy**: Route Claude API requests through a proxy
- **Context Management**: Manage brand voice, preferences, and conversation context

## Features

- 🧠 **Memory Pinning**: Store brand voice and preferences with tags
- 🔄 **API Proxy**: Route Anthropic API calls through custom proxy
- 📝 **Context Tags**: Organize context with tags like "brand", "preferences"
- 🚀 **Easy Demo**: Simple examples to get started

## Quick Start

### Prerequisites

- Node.js 18+ with ES modules support
- Memory MCP server running (default: `http://localhost:8015`)
- Optional: Anthropic API proxy (default: `http://localhost:8088`)

### Installation

```bash
npm install node-fetch
```

### Configuration

Set environment variables:

```bash
export MEMORY_MCP_URL="http://localhost:8015"
export PROXY_BASE_URL="http://localhost:8088"
export ANTHROPIC_API_KEY="your-api-key-here"
```

### Run Demo

```bash
node examples/demo.js
```

## Examples

### Memory Pinning

```javascript
const pin = await fetch(`${memoryUrl}/tools/memory.pin`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    text: "Brand voice: crisp, friendly, concise.",
    tags: ["brand"],
    kind: "pin"
  })
});
```

### Proxy API Call

```javascript
const resp = await fetch(`${proxyUrl}/v1/messages`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "anthropic-version": "2023-06-01",
    "x-api-key": anthropicKey
  },
  body: JSON.stringify({
    model: "claude-3-5-haiku-latest",
    max_tokens: 120,
    messages: [{ role: "user", content: "Say hi in one sentence." }]
  })
});
```

## Project Structure

```
ai-context-stack/
├── .github/
│   └── workflows/
│       └── ci.yml          # GitHub Actions CI
├── examples/
│   ├── demo.js            # Demo script
│   └── test.http          # HTTP request examples
├── .gitignore
└── README.md
```

## API Endpoints

### Memory MCP

- **POST** `/tools/memory.pin` - Pin context with tags
- **GET** `/tools/memory.search` - Search pinned context
- **DELETE** `/tools/memory.unpin` - Remove pinned context

### Proxy

- **POST** `/v1/messages` - Anthropic messages API (proxied)

## CI & Testing

GitHub Actions CI automatically runs on push:

```yaml
# See .github/workflows/ci.yml
```

Test HTTP requests:

```bash
# See examples/test.http
```

## Use Cases

### Brand Voice Management

Store and retrieve brand voice guidelines:

```javascript
await pin({
  text: "Brand voice: crisp, friendly, concise.",
  tags: ["brand", "voice"]
});
```

### User Preferences

Store user preferences for AI interactions:

```javascript
await pin({
  text: "User prefers technical explanations with code examples.",
  tags: ["preferences", "user"]
});
```

### Session Context

Maintain conversation context across sessions:

```javascript
await pin({
  text: "Project: Building e-commerce platform with React",
  tags: ["project", "context"]
});
```

## Configuration Options

| Variable | Default | Description |
|----------|---------|-------------|
| `MEMORY_MCP_URL` | `http://localhost:8015` | Memory MCP server URL |
| `PROXY_BASE_URL` | `http://localhost:8088` | Anthropic API proxy URL |
| `ANTHROPIC_API_KEY` | `sk-ant-...` | Your Anthropic API key |

## Requirements

- Node.js 18+ (ES modules)
- Memory MCP server
- Optional: Anthropic API proxy

## License

MIT

## Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Support

For issues or questions:
- Open a GitHub issue
- Check existing documentation
- Review examples in `/examples`

---

**Built for AI context management and MCP integration**

🔧 Part of the EyeSights technology stack
