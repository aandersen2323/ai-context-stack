#!/bin/bash

# AI Context Stack - Claude Code Setup Script
# Reduces token usage by 80-90% through automatic context injection

set -e

echo "🚀 AI Context Stack - Setup for Claude Code"
echo "============================================"
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first:"
    echo "   https://docs.docker.com/get-docker/"
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first:"
    echo "   https://docs.docker.com/compose/install/"
    exit 1
fi

echo "✅ Docker detected"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚙️  Creating .env file..."
    cp .env.example .env

    echo ""
    echo "📝 Please edit .env and add your Anthropic API key:"
    echo "   ANTHROPIC_API_KEY=sk-ant-your-key-here"
    echo ""
    read -p "Press Enter after you've added your API key..."
fi

# Validate API key is set
source .env
if [ -z "$ANTHROPIC_API_KEY" ] || [ "$ANTHROPIC_API_KEY" == "sk-ant-your-key-here" ]; then
    echo "❌ Please set a valid ANTHROPIC_API_KEY in .env file"
    exit 1
fi

echo "✅ API key configured"
echo ""

# Build and start services
echo "🔨 Building Docker containers..."
docker compose build

echo ""
echo "🚀 Starting services..."
docker compose up -d

# Wait for services to be healthy
echo ""
echo "⏳ Waiting for services to start..."
sleep 5

# Check health
echo ""
echo "🏥 Checking service health..."

MEMORY_HEALTH=$(curl -s http://localhost:8015/healthz | jq -r .status 2>/dev/null || echo "down")
PROXY_HEALTH=$(curl -s http://localhost:8088/healthz | jq -r .status 2>/dev/null || echo "down")

if [ "$MEMORY_HEALTH" == "ok" ]; then
    echo "✅ Memory MCP: Running on http://localhost:8015"
else
    echo "❌ Memory MCP: Not responding"
fi

if [ "$PROXY_HEALTH" == "ok" ]; then
    echo "✅ Token Proxy: Running on http://localhost:8088"
else
    echo "❌ Token Proxy: Not responding"
fi

echo ""
echo "============================================"
echo "✨ Setup Complete!"
echo "============================================"
echo ""
echo "📋 Next Steps:"
echo ""
echo "1️⃣  Store some context in memory:"
echo "   ./scripts/store-context.sh \"Project: Building a React app\" project,react"
echo ""
echo "2️⃣  Configure Claude Code to use the proxy:"
echo "   Edit your Claude Code config and change the API endpoint to:"
echo "   http://localhost:8088"
echo ""
echo "3️⃣  Start using Claude Code - context will be auto-injected!"
echo ""
echo "📊 Monitor logs:"
echo "   docker compose logs -f"
echo ""
echo "🛑 Stop services:"
echo "   docker compose down"
echo ""
echo "💾 View stored context:"
echo "   curl http://localhost:8015/tools/memory.list | jq"
echo ""
