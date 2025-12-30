// src/lib/fileSelector.ts
import { SlskdFile, SlskdSearchResponseItem } from './slskd';

export interface ScoredFile {
    username: string;
    file: SlskdFile;
    score: number;
    speed: number;
}

export interface SelectionOptions {
    preferFlac: boolean;
    minBitrate: number;
    maxSizeMb: number;
}

export function selectBestFiles(
    responses: SlskdSearchResponseItem[],
    options: SelectionOptions
): ScoredFile[] {
    const scoredFiles: ScoredFile[] = [];

    for (const response of responses) {
        for (const file of response.files) {
            if (isSuspicious(file, options)) continue;

            const score = calculateScore(file, options);
            scoredFiles.push({
                username: response.username,
                file,
                score,
                speed: response.speed,
            });
        }
    }

    // Sort by score descending, then by speed
    return scoredFiles.sort((a, b) => {
        if (b.score !== a.score) {
            return b.score - a.score;
        }
        return b.speed - a.speed;
    });
}

function calculateScore(file: SlskdFile, options: SelectionOptions): number {
    let score = 0;

    // Bitrate scoring
    if (file.bitRate >= 320) score += 50;
    else if (file.bitRate >= 256) score += 30;
    else if (file.bitRate >= 192) score += 10;

    // Format preference
    const isFlac = file.filename.toLowerCase().endsWith('.flac');
    if (options.preferFlac && isFlac) {
        score += 100;
    } else if (!options.preferFlac && isFlac) {
        score -= 20; // Penalize if user specifically prefers MP3/smaller files
    }

    // Size scoring (avoid extremely small files that might be samples)
    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > 2) score += 10;

    // VBR preference (minor)
    if (file.isVariableBitRate) score += 5;

    return score;
}

function isSuspicious(file: SlskdFile, options: SelectionOptions): boolean {
    const sizeMb = file.size / (1024 * 1024);

    // Rule 1: File too small (likely not a full song)
    if (sizeMb < 0.5) return true;

    // Rule 2: File too large (unless it's a FLAC or we don't have a max)
    if (options.maxSizeMb > 0 && sizeMb > options.maxSizeMb && !file.filename.toLowerCase().endsWith('.flac')) {
        return true;
    }

    // Rule 3: Bitrate too low
    if (file.bitRate < options.minBitrate) return true;

    // Rule 4: Common junk files
    const lowerName = file.filename.toLowerCase();
    if (lowerName.includes('sample') || lowerName.includes('promo')) return true;

    return false;
}
