// Background service worker for Chrome extension
import type { Highlight, ExtensionMessage, ExtensionResponse } from './types';

// Simple test notification function
async function sendTestNotification() {
  try {
    console.log('Sending test notification...');

    // Check notification permission
    if (Notification.permission !== 'granted') {
      console.log('Requesting notification permission...');
      const permission = await Notification.requestPermission();
      console.log('Permission result:', permission);
      if (permission !== 'granted') {
        console.log('Notification permission denied');
        return;
      }
    }

    const notificationId = 'test-reminder-' + Date.now();

    await chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYiIGhlaWdodD0iMTYiIHZpZXdCb3g9IjAgMCAxNiAxNiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTEyIDJDMTMuMSAyIDE0IDIuOSAxNCA0VjEyQzE0IDEzLjEgMTMuMSAxNCAxMiAxNEg0QzIuOSAxNCAyIDEzLjEgMiAxMlY0QzIgMi45IDIuOSAyIDQgMkgxMlpNOCAxMEw2IDhMMCAxNEgxNkwxMCA4TDggMTBaIiBmaWxsPSIjZmY2YjMzIi8+Cjwvc3ZnPgo=',
      title: '🔔 REMINDER TEST',
      message: 'This is a test notification from Text Highlighter!',
      contextMessage: 'Reminder system is working!',
      priority: 2,
      requireInteraction: true,
      buttons: [
        { title: 'View Extension' },
        { title: 'Dismiss' }
      ]
    });

    console.log('Test notification sent successfully with ID:', notificationId);

    // Auto-clear after 10 seconds
    setTimeout(() => {
      chrome.notifications.clear(notificationId);
      console.log('Test notification auto-cleared');
    }, 10000);

  } catch (error) {
    console.error('Error sending test notification:', error);
  }
}

// Handle notification clicks
chrome.notifications.onClicked.addListener((notificationId) => {
  console.log('Notification clicked:', notificationId);
  if (notificationId.startsWith('test-reminder-') || notificationId.startsWith('reminder-')) {
    chrome.action.openPopup();
    chrome.notifications.clear(notificationId);
  }
});

// Handle notification button clicks
chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
  console.log('Notification button clicked:', notificationId, 'Button:', buttonIndex);
  if (notificationId.startsWith('test-reminder-') || notificationId.startsWith('reminder-')) {
    if (buttonIndex === 0) { // View Extension button
      chrome.action.openPopup();
    }
    chrome.notifications.clear(notificationId);
  }
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('Text Highlighter extension installed');

  // Initialize storage if needed
  chrome.storage.local.get(['highlights'], (result: { highlights?: Highlight[] }) => {
    if (!result.highlights) {
      chrome.storage.local.set({ highlights: [] });
    }
  });

  // Set up alarm for reminder checking
  chrome.alarms.create('reminderCheck', { periodInMinutes: 1 }, () => {
    console.log('Reminder alarm created successfully');
  });
});

// Also create alarm on startup in case extension was reloaded
chrome.runtime.onStartup.addListener(() => {
  console.log('Text Highlighter extension started');
  chrome.alarms.create('reminderCheck', { periodInMinutes: 1 });
});

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((
  request: ExtensionMessage, 
  _sender: chrome.runtime.MessageSender, 
  sendResponse: (response: ExtensionResponse) => void
) => {
  switch (request.action) {
    case 'getHighlights':
      chrome.storage.local.get(['highlights'], (result: { highlights?: Highlight[] }) => {
        sendResponse({ highlights: result.highlights || [] });
      });
      return true; // Will respond asynchronously

    case 'deleteHighlight':
      if (request.highlightId) {
        chrome.storage.local.get(['highlights'], (result: { highlights?: Highlight[] }) => {
          const highlights = result.highlights || [];
          const updatedHighlights = highlights.filter((h: Highlight) => h.id !== request.highlightId);
          chrome.storage.local.set({ highlights: updatedHighlights }, () => {
            sendResponse({ success: true });
          });
        });
      } else {
        sendResponse({ error: 'No highlight ID provided' });
      }
      return true;

    case 'clearAllHighlights':
      chrome.storage.local.set({ highlights: [] }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'summarizeText':
      if (request.text) {
        summarizeWithGemini(request.text)
          .then((summary: string) => sendResponse({ summary }))
          .catch((error: Error) => sendResponse({ error: error.message }));
      } else {
        sendResponse({ error: 'No text provided for summarization' });
      }
      return true;

    case 'testReminder':
      // Manual test function for reminders
      testReminderSystem();
      sendResponse({ success: true });
      return true;

    case 'checkRemindersNow':
      // Manual check for due reminders - for now just send a test notification
      sendTestNotification();
      sendResponse({ success: true });
      return true;

    default:
      sendResponse({ error: 'Unknown action' });
  }
});

// Manual test function for debugging reminders
function testReminderSystem() {
  console.log('Testing reminder system...');
  console.log('Current time:', new Date().toISOString());

  chrome.storage.local.get(['highlights'], (result) => {
    const highlights = result.highlights || [];
    console.log('Total highlights:', highlights.length);

    const highlightsWithReminders = highlights.filter((h: Highlight) => h.reminder);
    console.log('Highlights with reminders:', highlightsWithReminders.length);

    highlightsWithReminders.forEach((h: Highlight) => {
      console.log(`Highlight ${h.id}: reminder at ${h.reminder}, text: "${h.text.substring(0, 50)}..."`);
    });
  });
}

// Gemini integration for text summarization
async function summarizeWithGemini(text: string): Promise<string> {
  try {
    // Get Gemini API key from storage
    const result = await chrome.storage.local.get(['geminiApiKey']);
    const apiKey = result.geminiApiKey;
    
    if (!apiKey) {
      throw new Error('Gemini API key not configured. Please set it in the extension popup.');
    }

    const response = await fetch(`https://generativelanguage.googleapis.com/v1/models/gemini-1.5-pro-002:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Please provide a concise summary of this text in 2-3 sentences. Focus on the key points and main ideas:\n\n${text}`
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 150,
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}. ${errorData.error?.message || ''}`);
    }

    const data = await response.json();
    const summary = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!summary) {
      throw new Error('No summary generated by Gemini');
    }
    
    return summary.trim();
  } catch (error) {
    console.error('Error summarizing text with Gemini:', error);
    throw error;
  }
}
