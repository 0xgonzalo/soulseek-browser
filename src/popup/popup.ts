// src/popup/popup.ts
import './popup.css';
import { SlskdClient } from '../lib/slskd';
import { selectBestFiles } from '../lib/fileSelector';

// DOM Elements
const onboardingScreen = document.getElementById('onboarding-screen')!;
const mainScreen = document.getElementById('main-screen')!;
const songInfoEle = document.getElementById('song-info')!;
const detectBtn = document.getElementById('detect-btn') as HTMLButtonElement;
const searchBtn = document.getElementById('search-btn') as HTMLButtonElement;
const autoModeCheckbox = document.getElementById('auto-mode') as HTMLInputElement;
const resultsContainer = document.getElementById('results-container')!;
const resultsList = document.getElementById('results-list')!;
const statusBadge = document.getElementById('status-badge')!;
const openOptionsBtn = document.getElementById('open-options-btn') as HTMLButtonElement;
const retryConnectionBtn = document.getElementById('retry-connection-btn') as HTMLButtonElement;

const slskd = new SlskdClient();

// Check slskd connection on load
async function checkConnection(): Promise<boolean> {
    try {
        await slskd.getDownloads(); // Simple health check
        return true;
    } catch {
        return false;
    }
}

async function initializePopup() {
    // Load config
    const items: any = await chrome.storage.local.get(['slskdUrl', 'slskdKey']);
    slskd.updateConfig(
        String(items.slskdUrl || 'http://localhost:5030/api/v0'),
        String(items.slskdKey || '')
    );

    const connected = await checkConnection();

    if (connected) {
        onboardingScreen.classList.add('hidden');
        mainScreen.classList.remove('hidden');
    } else {
        onboardingScreen.classList.remove('hidden');
        mainScreen.classList.add('hidden');
    }
}

// Event Listeners for Onboarding
openOptionsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
});

retryConnectionBtn.addEventListener('click', async () => {
    retryConnectionBtn.textContent = 'Checking...';
    retryConnectionBtn.disabled = true;
    await initializePopup();
    retryConnectionBtn.textContent = 'Retry Connection';
    retryConnectionBtn.disabled = false;
});

// Main App Logic
async function getCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
}

async function detectSong() {
    songInfoEle.textContent = 'Detecting...';
    statusBadge.textContent = 'Detecting';
    const tab = await getCurrentTab();

    if (!tab?.id) {
        songInfoEle.textContent = 'No active tab found';
        return;
    }

    try {
        const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_METADATA' });

        if (response?.metadata && (response.metadata.artist || response.metadata.title)) {
            const { artist, title } = response.metadata;
            const query = artist ? `${artist} - ${title}` : title;
            songInfoEle.textContent = query;
            searchBtn.disabled = false;
            statusBadge.textContent = 'Identified';
            return;
        }

        songInfoEle.textContent = 'Metadata not found';
        statusBadge.textContent = 'Idle';
    } catch (error: any) {
        console.error('Detection error:', error);
        songInfoEle.textContent = 'Visit a supported site (YouTube, Spotify, SoundCloud)';
        statusBadge.textContent = 'Idle';
    }
}

detectBtn.addEventListener('click', detectSong);

searchBtn.addEventListener('click', async () => {
    const query = songInfoEle.textContent;
    if (!query || query === 'Detecting...' || query === 'Metadata not found') return;

    searchBtn.disabled = true;
    statusBadge.textContent = 'Searching';
    resultsContainer.classList.remove('hidden');
    resultsList.innerHTML = '<li>Searching Soulseek...</li>';

    try {
        const { id } = await slskd.createSearch(query);
        const status = await slskd.waitForSearchResults(id);

        const { preferFlac } = await chrome.storage.local.get('preferFlac');

        const bestFiles = selectBestFiles(status.responses, {
            preferFlac: !!preferFlac,
            minBitrate: 192,
            maxSizeMb: 100
        });

        displayResults(bestFiles.slice(0, 10));
        statusBadge.textContent = bestFiles.length > 0 ? 'Results Found' : 'No Results';
    } catch (error: any) {
        const isConnectionError = error.message.includes('fetch') || error.message.includes('network');
        if (isConnectionError) {
            resultsList.innerHTML = `<li class="error">
        <strong>Connection failed</strong><br>
        Is slskd running? Check Options for setup instructions.
      </li>`;
        } else {
            resultsList.innerHTML = `<li class="error">Search failed: ${error.message}</li>`;
        }
        statusBadge.textContent = 'Error';
    } finally {
        searchBtn.disabled = false;
    }
});

function displayResults(results: any[]) {
    resultsList.innerHTML = '';
    if (results.length === 0) {
        resultsList.innerHTML = '<li>No suitable files found.</li>';
        return;
    }

    results.forEach(res => {
        const li = document.createElement('li');
        li.className = 'result-item';

        const bitRate = res.file.bitRate;
        const sizeMb = (res.file.size / (1024 * 1024)).toFixed(1);
        const filename = res.file.filename.split('\\').pop()?.split('/').pop() || res.file.filename;

        li.innerHTML = `
      <div class="result-info">
        <div class="filename" title="${res.file.filename}">${filename}</div>
        <div class="meta">${bitRate}kbps • ${sizeMb}MB • ${res.username}</div>
      </div>
      <button class="dl-btn">↓</button>
    `;

        const dlBtn = li.querySelector('.dl-btn') as HTMLButtonElement;
        dlBtn.addEventListener('click', async () => {
            dlBtn.disabled = true;
            dlBtn.textContent = '...';
            try {
                await slskd.downloadFile(res.username, res.file);
                dlBtn.textContent = '✓';
                statusBadge.textContent = 'Downloading';
            } catch (e) {
                dlBtn.textContent = '✗';
                dlBtn.disabled = false;
            }
        });

        resultsList.appendChild(li);
    });
}

// Load settings
chrome.storage.local.get(['autoMode'], (res) => {
    autoModeCheckbox.checked = !!res.autoMode;
});

autoModeCheckbox.addEventListener('change', () => {
    chrome.storage.local.set({ autoMode: autoModeCheckbox.checked });
});

// Initialize
initializePopup();
