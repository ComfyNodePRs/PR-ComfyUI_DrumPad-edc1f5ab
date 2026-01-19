/**
 * Web Audio API handler for DrumPad
 * Provides low-latency audio playback with buffer caching
 */

export class DrumPadAudio {
    constructor() {
        this.audioContext = null;
        this.masterGain = null;
        this.bufferCache = new Map();
        this.activeSources = new Map();
        this.isInitialized = false;
    }

    /**
     * Initialize the audio context (must be called after user interaction)
     */
    async init() {
        if (this.isInitialized && this.audioContext?.state === 'running') {
            return true;
        }

        try {
            // Create or resume context
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }

            // Resume if suspended (browser autoplay policy)
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }

            // Create master gain node
            if (!this.masterGain) {
                this.masterGain = this.audioContext.createGain();
                this.masterGain.connect(this.audioContext.destination);
            }

            this.isInitialized = true;
            return true;
        } catch (e) {
            console.error('[DrumPadAudio] Failed to initialize:', e);
            return false;
        }
    }

    /**
     * Load and cache an audio buffer
     * @param {string} url - URL or path to audio file
     * @returns {Promise<AudioBuffer|null>}
     */
    async loadSound(url) {
        // Check cache first
        if (this.bufferCache.has(url)) {
            return this.bufferCache.get(url);
        }

        try {
            await this.init();

            // Fetch the audio file via our server endpoint
            const fetchUrl = `/drumpad/sound?path=${encodeURIComponent(url)}`;
            const response = await fetch(fetchUrl);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

            // Cache the buffer
            this.bufferCache.set(url, audioBuffer);
            return audioBuffer;
        } catch (e) {
            console.error(`[DrumPadAudio] Failed to load: ${url}`, e);
            return null;
        }
    }

    /**
     * Play a sound
     * @param {string} url - URL or path to audio file
     * @param {number} volume - Volume (0.0 to 1.0)
     * @param {string} id - Optional ID for tracking/stopping
     * @returns {Promise<boolean>}
     */
    async playSound(url, volume = 1.0, pitch = 1.0, id = null) {
        if (!url) return false;

        try {
            await this.init();

            const buffer = await this.loadSound(url);
            if (!buffer) return false;

            // Create source node
            const source = this.audioContext.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = pitch;

            // Create gain node for this sound
            const gainNode = this.audioContext.createGain();
            gainNode.gain.value = Math.max(0, Math.min(1, volume));

            // Connect: source -> gain -> master -> destination
            source.connect(gainNode);
            gainNode.connect(this.masterGain);

            // Track active source
            if (id !== null) {
                // Stop previous sound with same ID
                this.stopSound(id);
                this.activeSources.set(id, { source, gainNode });
            }

            // Clean up when done
            source.onended = () => {
                if (id !== null) {
                    this.activeSources.delete(id);
                }
            };

            // Play immediately
            source.start(0);
            return true;
        } catch (e) {
            console.error('[DrumPadAudio] Error playing sound:', e);
            return false;
        }
    }

    /**
     * Stop a specific sound
     * @param {string} id - Sound ID
     */
    stopSound(id) {
        const active = this.activeSources.get(id);
        if (active) {
            try {
                active.source.stop();
            } catch (e) {
                // Already stopped
            }
            this.activeSources.delete(id);
        }
    }

    /**
     * Stop all currently playing sounds
     */
    stopAllSounds() {
        for (const [id, active] of this.activeSources.entries()) {
            try {
                active.source.stop();
            } catch (e) {
                // Already stopped
            }
        }
        this.activeSources.clear();
    }

    /**
     * Set master volume
     * @param {number} volume - Volume (0.0 to 1.0)
     */
    setMasterVolume(volume) {
        if (this.masterGain) {
            this.masterGain.gain.value = Math.max(0, Math.min(1, volume));
        }
    }

    /**
     * Preload all sounds in a kit
     * @param {Object} sounds - {padIndex: soundPath}
     * @returns {Promise<number>} Number of successfully loaded sounds
     */
    async preloadKit(sounds) {
        let loaded = 0;
        const promises = [];

        for (const [index, path] of Object.entries(sounds)) {
            if (path) {
                promises.push(
                    this.loadSound(path).then(buffer => {
                        if (buffer) loaded++;
                    })
                );
            }
        }

        await Promise.all(promises);
        return loaded;
    }
}

// Singleton instance
let audioInstance = null;

export function getAudioEngine() {
    if (!audioInstance) {
        audioInstance = new DrumPadAudio();
    }
    return audioInstance;
}
