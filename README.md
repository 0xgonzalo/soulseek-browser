# Soulseek Sync Chrome Extension

Automatically detect what song is playing in your browser and download the best match via Soulseek (slskd).

## Features
- **DOM Detection**: Works with YouTube, Spotify Web, and SoundCloud.
- **Audio Fingerprinting**: Uses `tabCapture` and ACRCloud (infrastructure ready).
- **Soulseek Integration**: Communicates with local `slskd` instance.
- **Automatic Mode**: Automatically search and download songs as they play.
- **Manual Mode**: Popup UI to trigger detection and select specific files.
- **Smart Selection**: Algorithm prioritizes bitrate, exact matches, and optional FLAC preference.
- **Caching**: Avoids downloading the same song multiple times.

## Prerequisites
- macOS (Intel or Apple Silicon)
- A Soulseek account (free, create at [soulseekqt.net](https://www.soulseekqt.net))

## Quick Start

### 1. Setup slskd (One Command)
```bash
./setup.sh
```
This script will:
- Download slskd (no Docker required).
- Ask for your Soulseek credentials.
- Set up auto-start on login.
- Create a downloads folder at `~/.slskd/downloads`.

### 2. Get Your API Key
1. Open [http://localhost:5030](http://localhost:5030)
2. Log in (default: `admin`/`admin`)
3. Go to **Settings → Security** and copy your API Key.

### 3. Configure the Extension
1. Right-click the extension icon → **Options**.
2. Paste your API Key.
3. Done!

## Configuration
Open the extension options (right-click icon → Options) to configure:
- slskd API URL and Key.
- FLAC preference.

## License
MIT
