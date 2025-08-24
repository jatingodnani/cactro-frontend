// Types for the Chrome extension

export interface Highlight {
  id: string;
  text: string;
  url: string;
  title: string;
  timestamp: string;
  pageContext: string;
  summary?: string;
  // color removed - highlights use fixed color
  reminder?: string; // ISO date string for reminder
}

export interface ExtensionMessage {
  action: 'getHighlights' | 'deleteHighlight' | 'clearAllHighlights' | 'summarizeText' | 'testReminder' | 'checkRemindersNow';
  highlightId?: string;
  text?: string;
}

export interface ExtensionResponse {
  highlights?: Highlight[];
  success?: boolean;
  error?: string;
  summary?: string;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}
