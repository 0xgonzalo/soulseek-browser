# Browser-to-Soulseek Chrome Extension

## Development Plan

---

## 1. Technical Decisions

| Area | Decision | Rationale |
|------|----------|-----------|
| **Manifest** | Manifest V3 | Required for modern Chrome extensions. Service workers replace background pages. |
| **Language** | TypeScript | Type safety, better tooling, cleaner codebase. |
| **Bundler** | Vite + CRXJS | Fast HMR, first-class Chrome extension support. |
| **Popup UI** | Vanilla HTML/CSS/TS | Lightweight. No framework overhead for a simple popup. |
| **State** | `chrome.storage.local` | Persist cache, history, settings across sessions. |
| **Fingerprinting** | ACRCloud (primary) | Best accuracy. AudD as fallback option. |
| **HTTP Client** | Native `fetch` | No external deps needed. |

---

## 2. Project Structure

```
browser-2-slsk/
├── src/
│   ├── background/
│   │   ├── index.ts              # Service worker entry
│   │   ├── orchestrator.ts       # Main state machine
│   │   └── autoMode.ts           # Auto detection loop
│   ├── content/
│   │   ├── index.ts              # Content script entry
│   │   └── scrapers/
│   │       ├── youtube.ts
│   │       ├── spotify.ts
│   │       ├── soundcloud.ts
│   │       └── ...
│   ├── popup/
│   │   ├── index.html
│   │   ├── popup.ts
│   │   └── popup.css
│   ├── options/
│   │   ├── index.html
│   │   └── options.ts
│   ├── lib/
│   │   ├── slskd.ts              # slskd API client
│   │   ├── fingerprint.ts        # ACRCloud/AudD client
│   │   ├── fileSelector.ts       # Best-file algorithm
│   │   └── cache.ts              # Song cache logic
│   └── types/
│       └── index.ts              # Shared type definitions
├── public/
│   └── icons/
├── manifest.json
├── vite.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## 3. Development Milestones

### Phase 1: Foundation (Week 1)

| Task | Deliverable |
|------|-------------|
| Project scaffolding | Vite + CRXJS + TypeScript setup. |
| Manifest V3 config | Proper permissions: `tabCapture`, `storage`, `notifications`, host for `localhost:5030`. |
| Basic popup shell | HTML/CSS layout with placeholder buttons. |
| slskd API module | Implement `search()`, `download()`, `getStatus()`. |

### Phase 2: Song Detection (Week 2)

| Task | Deliverable |
|------|-------------|
| Content script scrapers | YouTube, Spotify, SoundCloud metadata extraction. |
| Message passing | Content → Background communication. |
| ACRCloud integration | Audio capture + fingerprinting when DOM fails. |
| Fallback logic | DOM → Fingerprint cascade. |

### Phase 3: Search & Download (Week 3)

| Task | Deliverable |
|------|-------------|
| Search flow | Query slskd, parse results. |
| File selection algorithm | Bitrate scoring, filename matching, FLAC preference. |
| Download trigger | POST to slskd, handle response. |
| Progress polling | Optional download status updates. |

### Phase 4: Modes & UX (Week 4)

| Task | Deliverable |
|------|-------------|
| Manual mode popup | Detect → Search → Results → Download UI. |
| Automatic mode loop | Background polling with cache checks. |
| Notifications | Browser notifications on download complete. |
| Options page | API key config, FLAC preference, auto mode toggle. |

### Phase 5: Polish & Testing (Week 5)

| Task | Deliverable |
|------|-------------|
| Cache & history | Persist processed songs, display history. |
| Error handling | Graceful failures, user feedback. |
| E2E testing | Manual test plan + automated smoke tests. |
| Documentation | README, inline docs. |

---

## 4. Implementation Steps

### 4.1 Scaffold Project

```bash
npm create vite@latest browser-2-slsk -- --template vanilla-ts
cd browser-2-slsk
npm install @crxjs/vite-plugin -D
```

### 4.2 Configure Manifest

```json
{
  "manifest_version": 3,
  "name": "Browser to Soulseek",
  "version": "0.1.0",
  "permissions": [
    "tabCapture",
    "storage",
    "notifications",
    "activeTab",
    "scripting"
  ],
  "host_permissions": [
    "http://localhost:5030/*",
    "https://identify-*.acrcloud.com/*"
  ],
  "background": {
    "service_worker": "src/background/index.ts",
    "type": "module"
  },
  "content_scripts": [{
    "matches": ["*://*.youtube.com/*", "*://*.spotify.com/*", "*://*.soundcloud.com/*"],
    "js": ["src/content/index.ts"]
  }],
  "action": {
    "default_popup": "src/popup/index.html"
  }
}
```

### 4.3 slskd Client Implementation

```typescript
// src/lib/slskd.ts
const BASE_URL = 'http://localhost:5030/api/v0';

export async function search(query: string, apiKey: string): Promise<SearchResult[]> {
  const res = await fetch(`${BASE_URL}/searches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
    body: JSON.stringify({ searchText: query }),
  });
  const { id } = await res.json();
  // Poll for results...
}
```

### 4.4 File Selection Algorithm

```typescript
// src/lib/fileSelector.ts
export function selectBestFile(results: FileResult[], preferFlac: boolean): FileResult | null {
  return results
    .filter(f => !isSuspicious(f))
    .sort((a, b) => {
      // FLAC preference
      if (preferFlac) {
        if (a.filename.endsWith('.flac') && !b.filename.endsWith('.flac')) return -1;
        if (!a.filename.endsWith('.flac') && b.filename.endsWith('.flac')) return 1;
      }
      // Bitrate (calculated from size/duration)
      return estimateBitrate(b) - estimateBitrate(a);
    })[0] ?? null;
}
```

---

## 5. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| **ACRCloud rate limits** | Fingerprinting blocked | Cache aggressively. Consider AudD backup. |
| **slskd API changes** | Broken integration | Pin slskd version. Wrap API calls for easy updates. |
| **tabCapture permissions** | User rejection | Clear onboarding. Explain why mic/audio access needed. |
| **Chrome policy changes** | Extension rejected | Follow Manifest V3 best practices. Avoid risky permissions. |
| **Audio capture quality** | Poor fingerprint matches | Capture sufficient sample length (~10-15s). |

---

## 6. Testing Strategy

### Unit Tests (Vitest)

- `fileSelector.ts` — scoring algorithm edge cases.
- `cache.ts` — hit/miss/expiry logic.
- `slskd.ts` — mock HTTP responses.

### Integration Tests

- Mock slskd server → full search/download flow.
- Mock ACRCloud → fingerprint response handling.

### Manual Test Matrix

| Scenario | Expected |
|----------|----------|
| YouTube playing known song | Detects from DOM, searches, downloads. |
| Spotify Web playing song | Detects from DOM. |
| Unknown page with audio | Falls back to fingerprinting. |
| slskd offline | Shows error, disables download. |
| No results found | Displays "No results" message. |
| Duplicate song | Skips (cache hit). |

### Browser Testing

- Chrome 120+
- Chromium-based Edge (optional)

---

## 7. Definition of Done

- [ ] Extension installs without errors.
- [ ] Manual mode: detect → search → download works.
- [ ] Automatic mode: continuous detection with notifications.
- [ ] Cache prevents duplicate downloads.
- [ ] Error states handled gracefully.
- [ ] README with setup instructions.
