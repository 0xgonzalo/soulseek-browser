// src/background/offscreen.ts

chrome.runtime.onMessage.addListener(async (message) => {
    if (message.target !== 'offscreen') return;

    if (message.type === 'START_AUDIO_CAPTURE') {
        startCapture(message.tabId);
    }
});

async function startCapture(tabId: number) {
    try {
        // In actual implementation, this needs to handle stream -> buffer -> identification
        console.log('Offscreen: Starting capture for tab', tabId);

        // We would use chrome.tabCapture.getMediaStreamId to get a stream in the background
        // but in MV3 the flow is:
        // 1. Popup calls chrome.tabCapture.getMediaStreamId
        // 2. Message sent to offscreen with streamId
        // 3. Offscreen uses navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } } })

        // This requires a complex handshake. For now, we'll log the intention.
    } catch (e) {
        console.error('Offscreen capture error:', e);
    }
}
