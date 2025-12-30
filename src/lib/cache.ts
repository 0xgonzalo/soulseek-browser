// src/lib/cache.ts

export class SongCache {
    private key = 'processed_songs';

    async isProcessed(artist: string, title: string): Promise<boolean> {
        const data = await chrome.storage.local.get(this.key);
        const processed = (data[this.key] as string[]) || [];
        const songId = this.generateId(artist, title);
        return processed.includes(songId);
    }

    async markAsProcessed(artist: string, title: string): Promise<void> {
        const data = await chrome.storage.local.get(this.key);
        const processed = (data[this.key] as string[]) || [];
        const songId = this.generateId(artist, title);

        if (!processed.includes(songId)) {
            processed.push(songId);
            // Keep only last 100 songs to avoid bloat
            if (processed.length > 100) processed.shift();
            await chrome.storage.local.set({ [this.key]: processed });
        }
    }

    private generateId(artist: string, title: string): string {
        return `${artist.toLowerCase()}|${title.toLowerCase()}`.trim();
    }
}
