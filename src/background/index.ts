import { SlskdClient } from '../lib/slskd';
import { SongCache } from '../lib/cache';
import { selectBestFiles } from '../lib/fileSelector';

const slskd = new SlskdClient();
const cache = new SongCache();

// Load initial config
chrome.storage.local.get(['slskdUrl', 'slskdKey'], (items: any) => {
    if (items.slskdUrl || items.slskdKey) {
        slskd.updateConfig(String(items.slskdUrl || 'http://localhost:5030/api/v0'), String(items.slskdKey || ''));
    }
});

// Update config on change
chrome.storage.onChanged.addListener((changes) => {
    if (changes.slskdUrl || changes.slskdKey) {
        chrome.storage.local.get(['slskdUrl', 'slskdKey'], (items: any) => {
            slskd.updateConfig(String(items.slskdUrl || 'http://localhost:5030/api/v0'), String(items.slskdKey || ''));
        });
    }
});

chrome.runtime.onInstalled.addListener(() => {
    console.log('Browser-to-Soulseek Extension Installed');
});

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    switch (message.type) {
        case 'SONG_CHANGED':
            handleSongChanged(message.metadata);
            break;
        case 'START_CAPTURE':
            startAudioCapture(sendResponse);
            return true; // async
    }
});

let activeDownloads = new Set<string>();

async function pollDownloads() {
    try {
        const downloads = await slskd.getDownloads();
        const currentDownloads = new Set(downloads.map((d: any) => `${d.username}:${d.filename}`));

        // Check for completions
        for (const id of activeDownloads) {
            if (!currentDownloads.has(id)) {
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: '/icons/icon128.png',
                    title: 'Download Complete',
                    message: id.split(':').pop() || 'A file has finished downloading.',
                });
                activeDownloads.delete(id);
            }
        }

        // Add new ones to active
        for (const id of currentDownloads) {
            activeDownloads.add(id);
        }
    } catch (e) {
        console.warn('Poll failed:', e);
    }
}

setInterval(pollDownloads, 10000);

async function handleSongChanged(metadata: any) {
    const { artist, title } = metadata;
    if (!artist && !title) return;

    const { autoMode } = await chrome.storage.local.get('autoMode');
    if (!autoMode) return;

    const query = artist ? `${artist} - ${title}` : title;

    if (await cache.isProcessed(artist, title)) {
        console.log('Skipping already processed song:', query);
        return;
    }

    console.log('Auto-mode: Searching for', query);
    try {
        const { id } = await slskd.createSearch(query);
        const status = await slskd.waitForSearchResults(id);

        const { preferFlac } = await chrome.storage.local.get('preferFlac');

        const bestFiles = selectBestFiles(status.responses, {
            preferFlac: !!preferFlac,
            minBitrate: 192,
            maxSizeMb: 100
        });

        if (bestFiles.length > 0) {
            const best = bestFiles[0];
            await slskd.downloadFile(best.username, best.file);
            await cache.markAsProcessed(artist, title);

            chrome.notifications.create({
                type: 'basic',
                iconUrl: '/icons/icon128.png',
                title: 'Auto-Download Started',
                message: `Best match found for ${query}. Download triggered.`,
            });
        }
    } catch (e) {
        console.error('Auto-mode error:', e);
    }
}

async function startAudioCapture(sendResponse: (response: any) => void) {
    try {
        sendResponse({ success: false, error: 'Not implemented' });
    } catch (e: any) {
        sendResponse({ success: false, error: e.message });
    }
}
