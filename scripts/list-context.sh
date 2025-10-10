#!/bin/bash

# List all stored context

echo "📋 Stored Context:"
echo "=================="
echo ""

RESPONSE=$(curl -s http://localhost:8015/tools/memory.list)

TOTAL=$(echo "$RESPONSE" | jq -r '.total')

if [ "$TOTAL" == "0" ] || [ -z "$TOTAL" ]; then
    echo "No context stored yet."
    echo ""
    echo "💡 Store some context first:"
    echo "   ./scripts/store-context.sh \"Your context here\" \"tag1,tag2\""
    exit 0
fi

echo "Total items: $TOTAL"
echo ""

echo "$RESPONSE" | jq -r '.items[] | "📌 [\(.tags | join(", "))] \(.text)\n   Handle: \(.handle)\n   Time: \(.timestamp)\n"'
