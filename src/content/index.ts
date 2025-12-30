// src/content/index.ts

interface SongMetadata {
    artist: string;
    title: string;
}

function scrapeMetadata(): SongMetadata | null {
    const host = window.location.hostname;

    if (host.includes('youtube.com')) {
        const titleEle = document.querySelector('ytd-video-primary-info-renderer h1.title yt-formatted-string');
        if (!titleEle) return null;
        const fullTitle = titleEle.textContent || '';
        if (fullTitle.includes(' - ')) {
            const parts = fullTitle.split(' - ');
            return { artist: parts[0].trim(), title: parts[1].trim() };
        }
        return { artist: '', title: fullTitle.trim() };
    }

    if (host.includes('spotify.com')) {
        const trackName = document.querySelector('[data-testid="now-playing-widget"] [data-testid="context-item-link"]')?.textContent;
        const artistName = document.querySelector('[data-testid="now-playing-widget"] [data-testid="context-item-info-artist"]')?.textContent;
        if (trackName && artistName) {
            return { artist: artistName, title: trackName };
        }
    }

    if (host.includes('soundcloud.com')) {
        const titleEle = document.querySelector('.playbackSoundBadge__titleLink');
        const artistEle = document.querySelector('.playbackSoundBadge__lightLink');
        if (titleEle && artistEle) {
            return { artist: artistEle.getAttribute('title') || artistEle.textContent || '', title: titleEle.getAttribute('title') || titleEle.textContent || '' };
        }
    }

    return null;
}

// Listen for messages from background/popup
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request.type === 'GET_METADATA') {
        const metadata = scrapeMetadata();
        sendResponse({ metadata });
    }
    return true;
});

// Periodic check to notify background if metadata changes (for auto-mode)
let lastMetadata: SongMetadata | null = null;
setInterval(() => {
    const current = scrapeMetadata();
    if (current && (current.title !== lastMetadata?.title || current.artist !== lastMetadata?.artist)) {
        lastMetadata = current;
        chrome.runtime.sendMessage({ type: 'SONG_CHANGED', metadata: current });
    }
}, 5000);
