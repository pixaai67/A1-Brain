export interface LogMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  text: string;
  timestamp: Date;
  groundingMetadata?: {
    groundingChunks?: Array<{
      web?: {
        uri?: string;
        title?: string;
      };
      maps?: {
        uri?: string;
        title?: string;
      };
    }>
  };
}

export interface LiveConfig {
  model: string;
  systemInstruction?: string;
  voiceName?: string;
}

// Minimal definition for the Blob type used in audio utils
export interface PCMData {
  data: string; // base64
  mimeType: string;
}