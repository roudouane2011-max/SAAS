#!/usr/bin/env bash
# ==============================================================================
# EL GOLEA CLOUD — Safe Cleanup & Security Hardening Script for Legacy Repos
# Cleans accidental Chrome profile files (.dart_tool/) in wassalni and
# temporary Kotlin error logs in layali-tv-source WITHOUT touching source code.
#
# Usage:
#   ./scripts/cleanup-legacy-repos.sh /path/to/wassalni /path/to/layali-tv-source
# ==============================================================================
set -euo pipefail

WASSALNI_DIR="${1:-}"
LAYALI_DIR="${2:-}"

if [[ -z "$WASSALNI_DIR" && -z "$LAYALI_DIR" ]]; then
  echo "Usage: $0 [/path/to/wassalni] [/path/to/layali-tv-source]"
  exit 1
fi

if [[ -n "$WASSALNI_DIR" && -d "$WASSALNI_DIR" ]]; then
  echo "🔒 Cleaning wassalni at: $WASSALNI_DIR"
  cd "$WASSALNI_DIR"
  rm -rf admin/.dart_tool driver/.dart_tool passenger/.dart_tool .dart_tool
  rm -rf build dist coverage .DS_Store
  find . -name "*.log" -not -path "./.git/*" -delete

  cat > .gitignore <<'EOF'
# Dependencies & Builds
node_modules/
build/
dist/
coverage/
.dart_tool/
.flutter-plugins-dependencies
.pub-cache/
.pub/
.idea/
.vscode/

# Secrets & Firebase Configs (keep local only, do NOT commit secrets)
.env
.env.*
!.env.example
*google-services*.json
google-services.json
firebase_options.dart
*.jks
*.keystore

# Logs & OS
*.log
.DS_Store
Thumbs.db
EOF

  echo "✅ wassalni local files cleaned & .gitignore hardened."
  echo "   Next steps inside wassalni:"
  echo "   git rm -r --cached admin/.dart_tool driver/.dart_tool passenger/.dart_tool 2>/dev/null || true"
  echo "   git add .gitignore && git commit -m 'security: remove accidental .dart_tool Chrome profile files & harden .gitignore'"
  echo "   git push origin main"
fi

if [[ -n "$LAYALI_DIR" && -d "$LAYALI_DIR" ]]; then
  echo "🔒 Cleaning layali-tv-source at: $LAYALI_DIR"
  cd "$LAYALI_DIR"
  rm -rf .kotlin/errors
  if ! grep -qxF '.kotlin/' .gitignore 2>/dev/null; then
    echo -e "\n.kotlin/\n*.log" >> .gitignore
  fi
  echo "✅ layali-tv-source cleaned."
  echo "   Next steps inside layali-tv-source:"
  echo "   git rm -r --cached .kotlin 2>/dev/null || true"
  echo "   git add .gitignore && git commit -m 'chore: remove tracked .kotlin error logs & update .gitignore'"
  echo "   git push origin main"
fi
