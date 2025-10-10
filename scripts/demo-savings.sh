#!/bin/bash

# AI Context Stack - Before/After Token Savings Demo
# This script demonstrates the token savings visually

set -e

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  AI Context Stack - Token Savings Demonstration             ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Sample context (realistic project context)
SAMPLE_CONTEXTS=(
  "Project: Building a React e-commerce platform with TypeScript, Vite, and Tailwind CSS. Uses Redux for state management, React Router for navigation, and Axios for API calls. Target: modern SPA with SSR support.|project,react,typescript|500"
  "Coding Standards: Use functional components with hooks. Follow Airbnb style guide. Use TypeScript strict mode. Prefer const over let. Use meaningful variable names. Maximum line length 100 characters. Use Prettier for formatting.|standards,react,typescript|300"
  "Architecture: Follow feature-based folder structure. Each feature has components/, hooks/, utils/, and types/ folders. Shared code in src/shared/. API layer in src/services/. State management in src/store/.|architecture,react|250"
  "API Configuration: Base URL is https://api.ecommerce-example.com/v1/. All endpoints require JWT token in Authorization header. Token stored in localStorage. Refresh token endpoint: /auth/refresh. Rate limit: 100 requests/minute.|api,config|350"
  "Dependencies: React 18.2.0, TypeScript 5.0.4, Vite 4.3.9, TailwindCSS 3.3.2, Redux Toolkit 1.9.5, React Router 6.11.2, Axios 1.4.0, date-fns 2.30.0, zod for validation.|dependencies,react|200"
)

# Calculate total context tokens
TOTAL_CONTEXT_TOKENS=0
for context in "${SAMPLE_CONTEXTS[@]}"; do
  IFS='|' read -r text tags tokens <<< "$context"
  TOTAL_CONTEXT_TOKENS=$((TOTAL_CONTEXT_TOKENS + tokens))
done

echo "📊 Sample Project Context:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

for i in "${!SAMPLE_CONTEXTS[@]}"; do
  IFS='|' read -r text tags tokens <<< "${SAMPLE_CONTEXTS[$i]}"
  NUM=$((i + 1))
  echo "$NUM. [$(echo $tags | tr ',' ', ')] ($tokens tokens)"
  echo "   ${text:0:70}..."
  echo ""
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Total Context: $TOTAL_CONTEXT_TOKENS tokens"
echo ""

# Simulate conversations
echo "💬 Simulating 10 Coding Sessions:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

SESSIONS=(
  "Build a product listing page with filtering|50"
  "Add shopping cart functionality|45"
  "Implement user authentication|55"
  "Create checkout flow with payment|60"
  "Add product search with autocomplete|50"
  "Implement order history page|45"
  "Add product reviews and ratings|50"
  "Create admin dashboard|55"
  "Add email notifications|40"
  "Implement analytics tracking|45"
)

# Calculate WITHOUT proxy
echo "❌ WITHOUT AI Context Stack:"
echo "─────────────────────────────────────────────────────────────"
echo ""

WITHOUT_TOTAL=0
for i in "${!SESSIONS[@]}"; do
  IFS='|' read -r question question_tokens <<< "${SESSIONS[$i]}"
  SESSION_NUM=$((i + 1))
  SESSION_TOTAL=$((TOTAL_CONTEXT_TOKENS + question_tokens))
  WITHOUT_TOTAL=$((WITHOUT_TOTAL + SESSION_TOTAL))

  printf "Session %2d: \"%s\"\n" "$SESSION_NUM" "$question"
  echo "           Context sent: $TOTAL_CONTEXT_TOKENS tokens (project + standards + api + etc.)"
  echo "           Question: $question_tokens tokens"
  echo "           Total: $SESSION_TOTAL tokens"
  echo ""
done

echo "─────────────────────────────────────────────────────────────"
printf "Total tokens (10 sessions): %'d tokens\n" "$WITHOUT_TOTAL"
echo ""
echo ""

# Calculate WITH proxy
echo "✅ WITH AI Context Stack:"
echo "─────────────────────────────────────────────────────────────"
echo ""

WITH_TOTAL=0
REFERENCE_TOKENS=50  # Cost to reference stored context

for i in "${!SESSIONS[@]}"; do
  IFS='|' read -r question question_tokens <<< "${SESSIONS[$i]}"
  SESSION_NUM=$((i + 1))

  if [ $i -eq 0 ]; then
    # First session: store context
    SESSION_TOTAL=$((TOTAL_CONTEXT_TOKENS + question_tokens))
    printf "Session %2d: \"%s\" (storing context)\n" "$SESSION_NUM" "$question"
    echo "           Context stored: $TOTAL_CONTEXT_TOKENS tokens (ONE TIME)"
    echo "           Question: $question_tokens tokens"
    echo "           Total: $SESSION_TOTAL tokens"
  else
    # Subsequent sessions: reference context
    SESSION_TOTAL=$((REFERENCE_TOKENS + question_tokens))
    printf "Session %2d: \"%s\"\n" "$SESSION_NUM" "$question"
    echo "           Context reference: $REFERENCE_TOKENS tokens (auto-injected!)"
    echo "           Question: $question_tokens tokens"
    echo "           Total: $SESSION_TOTAL tokens"
  fi

  WITH_TOTAL=$((WITH_TOTAL + SESSION_TOTAL))
  echo ""
done

echo "─────────────────────────────────────────────────────────────"
printf "Total tokens (10 sessions): %'d tokens\n" "$WITH_TOTAL"
echo ""
echo ""

# Calculate savings
TOKENS_SAVED=$((WITHOUT_TOTAL - WITH_TOTAL))
PERCENT_SAVED=$((TOKENS_SAVED * 100 / WITHOUT_TOTAL))
COST_WITHOUT=$(awk "BEGIN {printf \"%.2f\", $WITHOUT_TOTAL * 0.002 / 1000}")
COST_WITH=$(awk "BEGIN {printf \"%.2f\", $WITH_TOTAL * 0.002 / 1000}")
COST_SAVED=$(awk "BEGIN {printf \"%.2f\", $COST_WITHOUT - $COST_WITH}")

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                    💰 SAVINGS SUMMARY                        ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "┌──────────────────────────────────────────────────────────────┐"
printf "│ WITHOUT AI Context Stack:  %'10d tokens             │\n" "$WITHOUT_TOTAL"
printf "│ WITH AI Context Stack:     %'10d tokens             │\n" "$WITH_TOTAL"
echo "├──────────────────────────────────────────────────────────────┤"
printf "│ Tokens Saved:              %'10d tokens             │\n" "$TOKENS_SAVED"
printf "│ Percentage Saved:                     %2d%%                 │\n" "$PERCENT_SAVED"
echo "└──────────────────────────────────────────────────────────────┘"
echo ""
echo "💵 Cost Analysis (at \$0.002 per 1K tokens):"
echo "┌──────────────────────────────────────────────────────────────┐"
printf "│ WITHOUT: \$%-6s  │  WITH: \$%-6s  │  SAVED: \$%-6s      │\n" "$COST_WITHOUT" "$COST_WITH" "$COST_SAVED"
echo "└──────────────────────────────────────────────────────────────┘"
echo ""

# Monthly projection
MONTHLY_WITHOUT=$((WITHOUT_TOTAL * 30))
MONTHLY_WITH=$((WITH_TOTAL * 30))
MONTHLY_SAVED=$((MONTHLY_WITHOUT - MONTHLY_WITH))
MONTHLY_COST_WITHOUT=$(awk "BEGIN {printf \"%.2f\", $MONTHLY_WITHOUT * 0.002 / 1000}")
MONTHLY_COST_WITH=$(awk "BEGIN {printf \"%.2f\", $MONTHLY_WITH * 0.002 / 1000}")
MONTHLY_COST_SAVED=$(awk "BEGIN {printf \"%.2f\", $MONTHLY_COST_WITHOUT - $MONTHLY_COST_WITH}")

echo "📅 Monthly Projection (10 sessions/day × 30 days):"
echo "┌──────────────────────────────────────────────────────────────┐"
printf "│ Tokens saved per month:    %'10d tokens             │\n" "$MONTHLY_SAVED"
printf "│ Cost saved per month:             \$%-8s             │\n" "$MONTHLY_COST_SAVED"
echo "└──────────────────────────────────────────────────────────────┘"
echo ""

echo "🎉 KEY BENEFITS:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ $PERCENT_SAVED% reduction in token usage"
echo "✅ Save ${MONTHLY_SAVED} tokens per month"
echo "✅ Stay under Anthropic's token limits"
echo "✅ Completely automatic - no workflow changes needed"
echo "✅ Context stored once, used forever"
echo ""
echo "🚀 Get Started:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Run: ./setup-claude-code.sh"
echo "2. Store your context: ./scripts/store-context.sh \"Your context\" \"tags\""
echo "3. Configure Claude Code to use: http://localhost:8088"
echo "4. Start saving tokens immediately!"
echo ""
