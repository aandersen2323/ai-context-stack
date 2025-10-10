#!/bin/bash

# Test the token proxy with a simple API call

if [ -z "$ANTHROPIC_API_KEY" ]; then
    echo "❌ ANTHROPIC_API_KEY not set"
    echo "   Run: source .env"
    exit 1
fi

echo "🧪 Testing Token Proxy..."
echo "========================"
echo ""
echo "📤 Sending test request to proxy..."

RESPONSE=$(curl -s -X POST http://localhost:8088/v1/messages \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -d '{
    "model": "claude-3-5-haiku-latest",
    "max_tokens": 50,
    "messages": [
      {"role": "user", "content": "Say hi in one sentence"}
    ]
  }')

if echo "$RESPONSE" | jq -e .error > /dev/null 2>&1; then
    echo "❌ Request failed:"
    echo "$RESPONSE" | jq .
    exit 1
fi

CONTENT=$(echo "$RESPONSE" | jq -r '.content[0].text')
INPUT_TOKENS=$(echo "$RESPONSE" | jq -r '.usage.input_tokens')
OUTPUT_TOKENS=$(echo "$RESPONSE" | jq -r '.usage.output_tokens')

echo "✅ Success!"
echo ""
echo "Response: $CONTENT"
echo ""
echo "📊 Token Usage:"
echo "   Input:  $INPUT_TOKENS tokens"
echo "   Output: $OUTPUT_TOKENS tokens"
echo ""
echo "💡 Check docker logs to see if context was injected:"
echo "   docker compose logs token-proxy | tail -20"
