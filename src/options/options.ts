// src/options/options.ts

const urlInput = document.getElementById('slskd-url') as HTMLInputElement;
const keyInput = document.getElementById('slskd-key') as HTMLInputElement;
const flacCheckbox = document.getElementById('prefer-flac') as HTMLInputElement;
const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const statusEle = document.getElementById('status')!;

function saveOptions() {
    const url = urlInput.value || 'http://localhost:5030/api/v0';
    const key = keyInput.value;
    const preferFlac = flacCheckbox.checked;

    chrome.storage.local.set({
        slskdUrl: url,
        slskdKey: key,
        preferFlac: preferFlac
    }, () => {
        statusEle.textContent = 'Settings saved.';
        setTimeout(() => {
            statusEle.textContent = '';
        }, 2000);
    });
}

function restoreOptions() {
    chrome.storage.local.get({
        slskdUrl: 'http://localhost:5030/api/v0',
        slskdKey: '',
        preferFlac: false
    }, (items: any) => {
        urlInput.value = items.slskdUrl;
        keyInput.value = items.slskdKey;
        flacCheckbox.checked = items.preferFlac;
    });
}

document.addEventListener('DOMContentLoaded', restoreOptions);
saveBtn.addEventListener('click', saveOptions);
