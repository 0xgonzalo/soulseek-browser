#!/bin/bash
# Browser-to-Soulseek slskd Setup Script (Native Binary)
# No Docker required!

set -e

SLSKD_VERSION="0.22.2"
SLSKD_URL="https://github.com/slskd/slskd/releases/download/${SLSKD_VERSION}/slskd-${SLSKD_VERSION}-osx-x64.zip"
SLSKD_DIR="$HOME/.slskd"
SLSKD_BIN="$SLSKD_DIR/slskd"
DOWNLOADS_DIR="$SLSKD_DIR/downloads"
SHARED_DIR="$SLSKD_DIR/shared"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║     Browser-to-Soulseek: slskd Setup (No Docker Required)    ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Create directories
mkdir -p "$SLSKD_DIR" "$DOWNLOADS_DIR" "$SHARED_DIR"
echo "✓ Created directories at $SLSKD_DIR"

# Download slskd if not present
if [ ! -f "$SLSKD_BIN" ]; then
    echo "⏳ Downloading slskd v${SLSKD_VERSION}..."
    curl -L -o /tmp/slskd.zip "$SLSKD_URL"
    unzip -o /tmp/slskd.zip -d "$SLSKD_DIR"
    rm /tmp/slskd.zip
    chmod +x "$SLSKD_BIN"
    echo "✓ slskd downloaded and installed"
else
    echo "✓ slskd already installed"
fi

# Get Soulseek credentials
echo ""
echo "─────────────────────────────────────────────────────────────────"
echo "Enter your Soulseek credentials (create one at soulseekqt.net):"
echo "─────────────────────────────────────────────────────────────────"
read -p "Username: " SLSK_USERNAME
read -s -p "Password: " SLSK_PASSWORD
echo ""

if [ -z "$SLSK_USERNAME" ] || [ -z "$SLSK_PASSWORD" ]; then
    echo "❌ Username and password are required."
    exit 1
fi

# Create config file
cat > "$SLSKD_DIR/slskd.yml" << EOF
web:
  port: 5030
  authentication:
    disabled: false
    username: admin
    password: admin
soulseek:
  username: $SLSK_USERNAME
  password: $SLSK_PASSWORD
directories:
  downloads: $DOWNLOADS_DIR
  shared:
    - $SHARED_DIR
EOF

echo "✓ Configuration saved"

# Create LaunchAgent for auto-start
PLIST_PATH="$HOME/Library/LaunchAgents/com.slskd.plist"
mkdir -p "$HOME/Library/LaunchAgents"

cat > "$PLIST_PATH" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.slskd</string>
    <key>ProgramArguments</key>
    <array>
        <string>$SLSKD_BIN</string>
        <string>--config</string>
        <string>$SLSKD_DIR/slskd.yml</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$SLSKD_DIR/slskd.log</string>
    <key>StandardErrorPath</key>
    <string>$SLSKD_DIR/slskd.error.log</string>
</dict>
</plist>
EOF

# Stop existing and start fresh
launchctl unload "$PLIST_PATH" 2>/dev/null || true
launchctl load "$PLIST_PATH"

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                    ✅ Setup Complete!                        ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  slskd is now running at:  http://localhost:5030             ║"
echo "║  Downloads folder:         $DOWNLOADS_DIR"
echo "║  slskd will auto-start on login.                             ║"
echo "║                                                              ║"
echo "║  Default login:  admin / admin                               ║"
echo "║  Get your API Key: Settings → Security                       ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "Opening slskd in your browser..."
sleep 2
open "http://localhost:5030"
