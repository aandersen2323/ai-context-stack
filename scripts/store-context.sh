#!/bin/bash

# Store context in Memory MCP

if [ $# -lt 1 ]; then
    echo "Usage: ./store-context.sh \"context text\" [tag1,tag2,tag3]"
    echo ""
    echo "Examples:"
    echo "  ./store-context.sh \"Project: React app with TypeScript\" \"project,react,typescript\""
    echo "  ./store-context.sh \"Use snake_case for variables\" \"standards,python\""
    echo "  ./store-context.sh \"API base URL: https://api.example.com\" \"api,config\""
    exit 1
fi

TEXT="$1"
TAGS="${2:-context}"

# Convert comma-separated tags to JSON array
IFS=',' read -ra TAG_ARRAY <<< "$TAGS"
JSON_TAGS=$(printf '%s\n' "${TAG_ARRAY[@]}" | jq -R . | jq -s .)

RESPONSE=$(curl -s -X POST http://localhost:8015/tools/memory.pin \
  -H "Content-Type: application/json" \
  -d "{
    \"text\": \"$TEXT\",
    \"tags\": $JSON_TAGS,
    \"kind\": \"pin\"
  }")

HANDLE=$(echo "$RESPONSE" | jq -r '.handle')

if [ "$HANDLE" != "null" ] && [ -n "$HANDLE" ]; then
    echo "✅ Context stored successfully!"
    echo "   Handle: $HANDLE"
    echo "   Text: $TEXT"
    echo "   Tags: $TAGS"
else
    echo "❌ Failed to store context"
    echo "$RESPONSE" | jq .
fi
