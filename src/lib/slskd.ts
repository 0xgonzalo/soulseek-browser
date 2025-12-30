// src/lib/slskd.ts

export interface SlskdSearchResponse {
    id: string;
}

export interface SlskdFile {
    filename: string;
    size: number;
    bitRate: number;
    isVariableBitRate: boolean;
}

export interface SlskdSearchResponseItem {
    username: string;
    files: SlskdFile[];
    speed: number;
}

export interface SlskdSearchStatus {
    id: string;
    searchText: string;
    state: 'Completed' | 'InProgress' | 'Queued';
    responses: SlskdSearchResponseItem[];
}

export class SlskdClient {
    private baseUrl: string;
    private apiKey: string;

    constructor(baseUrl: string = 'http://localhost:5030/api/v0', apiKey: string = '') {
        this.baseUrl = baseUrl;
        this.apiKey = apiKey;
    }

    updateConfig(baseUrl: string, apiKey: string) {
        this.baseUrl = baseUrl;
        this.apiKey = apiKey;
    }

    private async fetch(endpoint: string, options: RequestInit = {}) {
        const headers = {
            'Content-Type': 'application/json',
            'X-API-Key': this.apiKey,
            ...options.headers,
        };

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            ...options,
            headers,
        });

        if (!response.ok) {
            throw new Error(`slskd API error: ${response.statusText}`);
        }

        if (response.status === 204) return null;
        return response.json();
    }

    async createSearch(searchText: string): Promise<SlskdSearchResponse> {
        return this.fetch('/searches', {
            method: 'POST',
            body: JSON.stringify({ searchText }),
        });
    }

    async getSearchStatus(searchId: string): Promise<SlskdSearchStatus> {
        return this.fetch(`/searches/${searchId}`);
    }

    async downloadFile(username: string, file: SlskdFile): Promise<void> {
        return this.fetch(`/transfers/downloads/${username}`, {
            method: 'POST',
            body: JSON.stringify({
                files: [{
                    filename: file.filename,
                    size: file.size
                }]
            }),
        });
    }

    async getDownloads(): Promise<any[]> {
        return this.fetch('/transfers/downloads');
    }

    async waitForSearchResults(searchId: string, timeoutMs: number = 30000): Promise<SlskdSearchStatus> {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
            const status = await this.getSearchStatus(searchId);
            if (status.state === 'Completed' || status.responses.length > 5) {
                return status;
            }
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
        return this.getSearchStatus(searchId);
    }
}
