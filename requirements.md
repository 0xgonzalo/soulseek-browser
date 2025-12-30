# Browser-to-Soulseek Chrome Extension

## Requirements Specification

---

## 1. Functional Requirements

### 1.1 Song Detection

| ID | Requirement |
|----|-------------|
| FR-1.1 | The extension **MUST** extract song metadata (artist, title, album) from the DOM of supported platforms. |
| FR-1.2 | Supported platforms: YouTube, Spotify Web, SoundCloud, Bandcamp, Tidal, Deezer, Apple Music Web. |
| FR-1.3 | When DOM metadata is unavailable, the extension **MUST** use `chrome.tabCapture` API to capture audio. |
| FR-1.4 | Captured audio **MUST** be sent to a fingerprinting service (ACRCloud or AudD) to identify the song. |
| FR-1.5 | Output of detection **MUST** be a normalized query string: `"Artist - Title"`. |

### 1.2 Soulseek Search & Download

| ID | Requirement |
|----|-------------|
| FR-2.1 | The extension **MUST** communicate with a local `slskd` instance via HTTP REST API (`http://localhost:5030`). |
| FR-2.2 | Perform search via `POST /api/v0/searches`. |
| FR-2.3 | Parse results including: `filename`, `bitrate`, `size`, `username`, `file_id`. |
| FR-2.4 | Apply file selection algorithm: prioritize highest *real* bitrate, exact matches, FLAC preference (optional). |
| FR-2.5 | Reject suspicious files (bitrate/size mismatch, anomalous filesizes). |
| FR-2.6 | Trigger download via `POST /api/v0/transfers/downloads/{username}`. |
| FR-2.7 | Optionally poll `GET /api/v0/transfers/downloads` to track progress. |

### 1.3 Operation Modes

| ID | Requirement |
|----|-------------|
| FR-3.1 | **Automatic Mode**: Continuously detect, search, and download without user intervention. |
| FR-3.2 | **Automatic Mode**: Show browser notification on download completion. |
| FR-3.3 | **Manual Mode**: Popup UI with "Detect Song", "Search Soulseek", and result list. |
| FR-3.4 | **Manual Mode**: Allow user to manually select file from results before downloading. |

### 1.4 Caching & History

| ID | Requirement |
|----|-------------|
| FR-4.1 | Maintain a cache of previously processed songs to avoid duplicate searches/downloads. |
| FR-4.2 | (Optional) Display a history of downloaded tracks in the popup. |
| FR-4.3 | (Optional) Allow clearing cache and history. |

### 1.5 File Management (Optional)

| ID | Requirement |
|----|-------------|
| FR-5.1 | (Optional) Rename downloaded files using metadata via File System Access API. |
| FR-5.2 | (Optional) Move files to a user-configured directory. |

---

## 2. Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | **Performance**: Audio fingerprinting should complete within 10 seconds. |
| NFR-2 | **Reliability**: Graceful degradation when services are unavailable. |
| NFR-3 | **Security**: API keys stored securely; no plaintext secrets in source. |
| NFR-4 | **Usability**: Clean, minimal popup UI with clear status indicators. |
| NFR-5 | **Maintainability**: Modular architecture with clear separation of concerns. |
| NFR-6 | **Compatibility**: Chrome/Chromium 120+. Manifest V3 compliant. |

---

## 3. System Architecture

```mermaid
graph TD
    subgraph Browser Tab
        A[Web Page with Audio]
    end

    subgraph Chrome Extension
        B[Content Script] -->|DOM Metadata| D[Background Service Worker]
        C[Tab Capture] -->|Audio Stream| D
        D -->|Query| E[Fingerprint API Module]
        D -->|Search/Download| F[slskd API Module]
        G[Popup UI] <-->|Commands/State| D
    end

    subgraph External Services
        E -->|Audio| H[ACRCloud / AudD]
        F -->|HTTP| I[slskd Daemon :5030]
    end

    H -->|Metadata JSON| E
    I -->|Results/Status| F
```

---

## 4. Component Responsibilities

| Component | Responsibility |
|-----------|----------------|
| **Content Script** | Scrape DOM for song metadata on supported platforms. Communicate with background via `chrome.runtime.sendMessage`. |
| **Background Service Worker** | Orchestration hub. Receives detection requests, manages state, coordinates API calls, handles auto mode polling. |
| **Popup UI** | Manual control interface. Displays song info, search results, download progress. |
| **Fingerprint API Module** | Abstracts ACRCloud/AudD. Input: audio buffer. Output: `{artist, title, album, duration}`. |
| **slskd API Module** | Wraps slskd REST API. Methods: `search()`, `download()`, `getDownloadStatus()`. |

---

## 5. User Flows

### 5.1 Automatic Mode

```mermaid
sequenceDiagram
    participant Tab
    participant BG as Background SW
    participant FP as Fingerprint API
    participant SL as slskd API

    loop Every N seconds
        Tab->>BG: Audio playing detected
        BG->>BG: Check cache
        alt Not cached
            BG->>FP: Identify song
            FP-->>BG: {artist, title}
            BG->>SL: Search "Artist - Title"
            SL-->>BG: Results[]
            BG->>BG: Select best file
            BG->>SL: Download file
            SL-->>BG: Download started
            BG->>BG: Update cache
        end
        BG-->>Tab: Notification (on complete)
    end
```

### 5.2 Manual Mode

```mermaid
sequenceDiagram
    participant User
    participant Popup
    participant BG as Background SW
    participant FP as Fingerprint API
    participant SL as slskd API

    User->>Popup: Click "Detect Song"
    Popup->>BG: detectSong()
    BG->>FP: Identify song
    FP-->>BG: {artist, title}
    BG-->>Popup: Display metadata

    User->>Popup: Click "Search Soulseek"
    Popup->>BG: search(query)
    BG->>SL: Search query
    SL-->>BG: Results[]
    BG-->>Popup: Display results

    User->>Popup: Select file & click Download
    Popup->>BG: download(file)
    BG->>SL: POST download
    SL-->>BG: Status
    BG-->>Popup: Progress updates
```

---

## 6. API Specifications

### 6.1 slskd REST API

> Base URL: `http://localhost:5030/api/v0`
> Auth: API key via `X-API-Key` header.

| Endpoint | Method | Body | Response |
|----------|--------|------|----------|
| `/searches` | POST | `{ "searchText": "Artist - Title" }` | `{ "id": "<uuid>" }` |
| `/searches/{id}` | GET | — | `{ "state": "...", "responses": [...] }` |
| `/transfers/downloads/{username}` | POST | `{ "files": [{ "filename": "...", "size": 123 }] }` | `202 Accepted` |
| `/transfers/downloads` | GET | — | `[ { "username": "...", "filename": "...", "state": "..." } ]` |

### 6.2 Fingerprinting API (ACRCloud Example)

> Endpoint: `https://identify-eu-west-1.acrcloud.com/v1/identify`
> Auth: HMAC signature with access key/secret.

| Field | Description |
|-------|-------------|
| `sample` | Base64-encoded audio snippet (~10s PCM). |
| `sample_bytes` | Byte length of audio data. |
| `timestamp` | Unix timestamp (ms). |

**Response (success)**:
```json
{
  "status": { "code": 0, "msg": "Success" },
  "metadata": {
    "music": [{
      "title": "Song Title",
      "artists": [{ "name": "Artist Name" }],
      "album": { "name": "Album Name" },
      "duration_ms": 240000
    }]
  }
}
```

---

## 7. Error Handling

| Scenario | Handling |
|----------|----------|
| No DOM metadata found | Fall back to audio fingerprinting. |
| Fingerprinting service failure | Retry 2x with exponential backoff. Show error in popup. |
| slskd not running | Display "slskd offline" status. Disable search/download. |
| No search results | Notify user. Suggest alternate query. |
| API key missing/invalid | Prompt user to configure in options page. |
