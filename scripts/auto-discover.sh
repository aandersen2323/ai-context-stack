#!/bin/bash

# AI Context Stack - Automatic Project Context Discovery
# Scans project files and automatically stores relevant context

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${1:-.}"
MEMORY_MCP_URL="${MEMORY_MCP_URL:-http://localhost:8015}"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  AI Context Stack - Auto-Discovery                          ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "📂 Scanning project: $PROJECT_DIR"
echo ""

DISCOVERED_COUNT=0

# Helper function to store context
store_context() {
  local text="$1"
  local tags="$2"
  local source="$3"

  echo "  💾 Storing: $source"
  echo "     Tags: $tags"

  curl -s -X POST "$MEMORY_MCP_URL/tools/memory.pin" \
    -H "Content-Type: application/json" \
    -d "{\"text\": \"$text\", \"tags\": [$(echo "$tags" | sed 's/,/","/g' | sed 's/^/"/' | sed 's/$/"/')]}" \
    > /dev/null

  DISCOVERED_COUNT=$((DISCOVERED_COUNT + 1))
  echo "     ✅ Stored"
  echo ""
}

# 1. Discover from package.json
if [ -f "$PROJECT_DIR/package.json" ]; then
  echo "🔍 Analyzing package.json..."

  # Extract project name and description
  if command -v jq &> /dev/null; then
    NAME=$(jq -r '.name // "unknown"' "$PROJECT_DIR/package.json")
    DESC=$(jq -r '.description // ""' "$PROJECT_DIR/package.json")

    # Extract dependencies
    DEPS=$(jq -r '.dependencies | keys | join(", ")' "$PROJECT_DIR/package.json" 2>/dev/null || echo "")
    DEV_DEPS=$(jq -r '.devDependencies | keys | join(", ")' "$PROJECT_DIR/package.json" 2>/dev/null || echo "")

    # Extract scripts
    SCRIPTS=$(jq -r '.scripts | keys | join(", ")' "$PROJECT_DIR/package.json" 2>/dev/null || echo "")

    # Detect framework
    FRAMEWORK="unknown"
    if echo "$DEPS" | grep -q "react"; then FRAMEWORK="react"; fi
    if echo "$DEPS" | grep -q "vue"; then FRAMEWORK="vue"; fi
    if echo "$DEPS" | grep -q "angular"; then FRAMEWORK="angular"; fi
    if echo "$DEPS" | grep -q "next"; then FRAMEWORK="next"; fi
    if echo "$DEPS" | grep -q "express"; then FRAMEWORK="express"; fi

    # Store project info
    PROJECT_CONTEXT="Project: $NAME. $DESC Framework: $FRAMEWORK. Available scripts: $SCRIPTS"
    store_context "$PROJECT_CONTEXT" "project,$FRAMEWORK,javascript" "package.json"

    # Store dependencies
    if [ -n "$DEPS" ]; then
      DEP_CONTEXT="Dependencies: $DEPS"
      store_context "$DEP_CONTEXT" "dependencies,$FRAMEWORK" "package.json (dependencies)"
    fi

    if [ -n "$DEV_DEPS" ]; then
      DEV_CONTEXT="Dev Dependencies: $DEV_DEPS"
      store_context "$DEV_CONTEXT" "dependencies,dev" "package.json (devDependencies)"
    fi
  else
    echo "  ⚠️  jq not installed, skipping detailed analysis"
  fi
fi

# 2. Discover from README.md
if [ -f "$PROJECT_DIR/README.md" ]; then
  echo "🔍 Analyzing README.md..."

  # Extract first 500 characters as project description
  README_EXCERPT=$(head -c 500 "$PROJECT_DIR/README.md" | tr '\n' ' ')

  store_context "Project Documentation: $README_EXCERPT" "project,documentation,readme" "README.md"
fi

# 3. Discover from tsconfig.json
if [ -f "$PROJECT_DIR/tsconfig.json" ]; then
  echo "🔍 Analyzing tsconfig.json..."

  if command -v jq &> /dev/null; then
    STRICT=$(jq -r '.compilerOptions.strict // false' "$PROJECT_DIR/tsconfig.json")
    TARGET=$(jq -r '.compilerOptions.target // "ES5"' "$PROJECT_DIR/tsconfig.json")
    MODULE=$(jq -r '.compilerOptions.module // "commonjs"' "$PROJECT_DIR/tsconfig.json")

    TS_CONTEXT="TypeScript Configuration: Strict mode: $STRICT, Target: $TARGET, Module: $MODULE"
    store_context "$TS_CONTEXT" "typescript,config,standards" "tsconfig.json"
  fi
fi

# 4. Discover from .eslintrc.* or eslint.config.js
ESLINT_FILE=""
for file in .eslintrc.js .eslintrc.json .eslintrc.yml eslint.config.js; do
  if [ -f "$PROJECT_DIR/$file" ]; then
    ESLINT_FILE="$file"
    break
  fi
done

if [ -n "$ESLINT_FILE" ]; then
  echo "🔍 Analyzing $ESLINT_FILE..."

  # Extract extends config
  if command -v jq &> /dev/null && [[ "$ESLINT_FILE" == *.json ]]; then
    EXTENDS=$(jq -r '.extends // [] | join(", ")' "$PROJECT_DIR/$ESLINT_FILE")
    ESLINT_CONTEXT="ESLint Configuration: Extends $EXTENDS"
    store_context "$ESLINT_CONTEXT" "eslint,standards,javascript" "$ESLINT_FILE"
  else
    # Just note that ESLint is configured
    store_context "ESLint is configured for code quality standards" "eslint,standards" "$ESLINT_FILE"
  fi
fi

# 5. Discover from .env.example
if [ -f "$PROJECT_DIR/.env.example" ]; then
  echo "🔍 Analyzing .env.example..."

  # Extract variable names (not values!) for context
  ENV_VARS=$(grep -v '^#' "$PROJECT_DIR/.env.example" | grep '=' | cut -d'=' -f1 | tr '\n' ', ' | sed 's/,$//')

  if [ -n "$ENV_VARS" ]; then
    ENV_CONTEXT="Environment Variables Required: $ENV_VARS (see .env.example for configuration)"
    store_context "$ENV_CONTEXT" "config,environment,api" ".env.example"
  fi
fi

# 6. Discover from docker-compose.yml
if [ -f "$PROJECT_DIR/docker-compose.yml" ]; then
  echo "🔍 Analyzing docker-compose.yml..."

  # Extract service names
  if command -v yq &> /dev/null; then
    SERVICES=$(yq eval '.services | keys | join(", ")' "$PROJECT_DIR/docker-compose.yml")
    DOCKER_CONTEXT="Docker Services: $SERVICES"
    store_context "$DOCKER_CONTEXT" "docker,architecture,infrastructure" "docker-compose.yml"
  else
    store_context "Docker Compose configuration is available" "docker,architecture" "docker-compose.yml"
  fi
fi

# 7. Discover from common config files
for config_file in .prettierrc .prettierrc.json prettier.config.js; do
  if [ -f "$PROJECT_DIR/$config_file" ]; then
    echo "🔍 Found $config_file..."
    store_context "Prettier is configured for code formatting" "prettier,standards,formatting" "$config_file"
    break
  fi
done

# 8. Discover from Vite/Webpack/etc configs
if [ -f "$PROJECT_DIR/vite.config.ts" ] || [ -f "$PROJECT_DIR/vite.config.js" ]; then
  echo "🔍 Found Vite configuration..."
  store_context "Vite is used as the build tool" "vite,build,config" "vite.config.*"
fi

if [ -f "$PROJECT_DIR/webpack.config.js" ]; then
  echo "🔍 Found Webpack configuration..."
  store_context "Webpack is used as the build tool" "webpack,build,config" "webpack.config.js"
fi

# 9. Discover from API documentation
for api_doc in API.md api.md CONTRIBUTING.md; do
  if [ -f "$PROJECT_DIR/$api_doc" ]; then
    echo "🔍 Analyzing $api_doc..."
    DOC_EXCERPT=$(head -c 500 "$PROJECT_DIR/$api_doc" | tr '\n' ' ')
    store_context "Documentation from $api_doc: $DOC_EXCERPT" "documentation,api,guidelines" "$api_doc"
    break
  fi
done

# 10. Detect architecture from folder structure
echo "🔍 Analyzing project structure..."

STRUCTURE_NOTES=""
if [ -d "$PROJECT_DIR/src/components" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}Component-based architecture. "; fi
if [ -d "$PROJECT_DIR/src/pages" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}Page-based routing. "; fi
if [ -d "$PROJECT_DIR/src/services" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}Service layer for API calls. "; fi
if [ -d "$PROJECT_DIR/src/store" ] || [ -d "$PROJECT_DIR/src/redux" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}State management implemented. "; fi
if [ -d "$PROJECT_DIR/src/hooks" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}Custom React hooks. "; fi
if [ -d "$PROJECT_DIR/src/utils" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}Utility functions. "; fi
if [ -d "$PROJECT_DIR/tests" ] || [ -d "$PROJECT_DIR/__tests__" ]; then STRUCTURE_NOTES="${STRUCTURE_NOTES}Test suite available. "; fi

if [ -n "$STRUCTURE_NOTES" ]; then
  store_context "Project Structure: $STRUCTURE_NOTES" "architecture,structure,project" "directory structure"
fi

# Summary
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "✅ Auto-Discovery Complete!"
echo ""
echo "📊 Discovered and stored: $DISCOVERED_COUNT context items"
echo ""
echo "💡 These contexts will be automatically injected in future conversations"
echo "   based on relevance to your questions."
echo ""
echo "🔍 View all stored context:"
echo "   $SCRIPT_DIR/list-context.sh"
echo ""
echo "🧪 Test the system:"
echo "   $SCRIPT_DIR/test-proxy.sh"
echo ""
