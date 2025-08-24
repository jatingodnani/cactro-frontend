import { useState, useEffect } from 'react';
import type { Highlight } from './types';
import './App.css';

function App() {
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [loading, setLoading] = useState(true);
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [summarizing, setSummarizing] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'site'>('date');

  useEffect(() => {
    loadHighlights();
    loadSettings();
  }, []);

  const loadHighlights = async () => {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getHighlights' });
      if (response.highlights) {
        setHighlights(response.highlights);
      }
    } catch (error) {
      console.error('Error loading highlights:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSettings = async () => {
    try {
      const result = await chrome.storage.local.get(['geminiApiKey']);
      if (result.geminiApiKey) {
        setGeminiApiKey(result.geminiApiKey);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const deleteHighlight = async (highlightId: string) => {
    try {
      await chrome.runtime.sendMessage({
        action: 'deleteHighlight',
        highlightId
      });
      setHighlights(highlights.filter(h => h.id !== highlightId));
    } catch (error) {
      console.error('Error deleting highlight:', error);
    }
  };

  const clearAllHighlights = async () => {
    if (confirm('Are you sure you want to delete all highlights?')) {
      try {
        await chrome.runtime.sendMessage({ action: 'clearAllHighlights' });
        setHighlights([]);
      } catch (error) {
        console.error('Error clearing highlights:', error);
      }
    }
  };

  const saveApiKey = async () => {
    try {
      await chrome.storage.local.set({ geminiApiKey });
      setShowSettings(false);
      // Show success notification
      const notification = document.createElement('div');
      notification.className = 'notification success';
      notification.textContent = 'Gemini API key saved successfully!';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
    } catch (error) {
      console.error('Error saving API key:', error);
      // Show error notification
      const notification = document.createElement('div');
      notification.className = 'notification error';
      notification.textContent = 'Error saving API key';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
    }
  };

  const summarizeHighlight = async (highlight: Highlight) => {
    if (!geminiApiKey) {
      const notification = document.createElement('div');
      notification.className = 'notification warning';
      notification.textContent = 'Please configure your Gemini API key first.';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 3000);
      setShowSettings(true);
      return;
    }

    setSummarizing(highlight.id);

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'summarizeText',
        text: highlight.text
      });

      if (response.summary) {
        // Update the highlight with the summary
        const updatedHighlights = highlights.map(h =>
          h.id === highlight.id
            ? { ...h, summary: response.summary }
            : h
        );
        setHighlights(updatedHighlights);

        // Save updated highlights to storage
        await chrome.storage.local.set({ highlights: updatedHighlights });

        // Show success notification
        const notification = document.createElement('div');
        notification.className = 'notification success';
        notification.textContent = 'Summary generated successfully!';
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
      } else if (response.error) {
        throw new Error(response.error);
      }
    } catch (error) {
      console.error('Error summarizing:', error);
      const notification = document.createElement('div');
      notification.className = 'notification error';
      notification.textContent = `Failed to generate summary: ${error}`;
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 4000);
    } finally {
      setSummarizing(null);
    }
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const openOriginalPage = (url: string) => {
    chrome.tabs.create({ url });
  };

  const getFilteredAndSortedHighlights = () => {
    let filtered = highlights;

    if (searchTerm) {
      filtered = highlights.filter(h =>
        h.text.toLowerCase().includes(searchTerm.toLowerCase()) ||
        h.title.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    return filtered.sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      } else {
        return a.title.localeCompare(b.title);
      }
    });
  };

  const getDomainFromUrl = (url: string) => {
    try {
      return new URL(url).hostname.replace('www.', '');
    } catch {
      return url;
    }
  };

  if (loading) {
    return (
      <div className="app">
        <div className="loading">
          <div className="loading-spinner"></div>
          <span>Loading highlights...</span>
        </div>
      </div>
    );
  }

  const filteredHighlights = getFilteredAndSortedHighlights();

  return (
    <div className="app">
      <header className="header">
        <div className="header-top">
          <div className="logo-section">
            <div className="logo">✨</div>
            <h1>Text Highlighter</h1>
          </div>
          <div className="header-actions">
            <button
              className="icon-btn settings-btn"
              onClick={() => setShowSettings(!showSettings)}
              title="Settings"
            >
              ⚙️
            </button>
            {highlights.length > 0 && (
              <button
                className="icon-btn clear-btn"
                onClick={clearAllHighlights}
                title="Clear all highlights"
              >
                🗑️
              </button>
            )}
          </div>
        </div>

        {highlights.length > 0 && (
          <div className="header-controls">
            <div className="search-bar">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search highlights..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'site')}
              className="sort-select"
            >
              <option value="date">Sort by Date</option>
              <option value="site">Sort by Site</option>
            </select>
          </div>
        )}
      </header>

      {showSettings && (
        <div className="settings">
          <div className="settings-header">
            <h3>🤖 Gemini AI Settings</h3>
            <button
              className="close-btn"
              onClick={() => setShowSettings(false)}
            >
              ✕
            </button>
          </div>
          <div className="settings-content">
            <p className="settings-description">
              Get your free Gemini API key from{' '}
              <a href="https://makersuite.google.com/app/apikey" target="_blank" rel="noopener noreferrer">
                Google AI Studio
              </a>{' '}
              to enable AI summaries of your highlights.
            </p>
            <div className="input-group">
              <label htmlFor="apiKey">API Key</label>
              <input
                id="apiKey"
                type="password"
                placeholder="Enter your Gemini API key"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                className="api-key-input"
              />
            </div>
            <div className="settings-actions">
              <button onClick={saveApiKey} className="primary-btn">
                Save Configuration
              </button>
              <button onClick={() => setShowSettings(false)} className="secondary-btn">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="main">
        {highlights.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📖</div>
            <h2>No highlights yet</h2>
            <p>Start highlighting text on any webpage to see your highlights here.</p>
            <div className="instructions">
              <h3>How to use:</h3>
              <div className="instruction-steps">
                <div className="step">
                  <span className="step-number">1</span>
                  <span>Select any text on a webpage</span>
                </div>
                <div className="step">
                  <span className="step-number">2</span>
                  <span>Click "Save Highlight" in the popup</span>
                </div>
                <div className="step">
                  <span className="step-number">3</span>
                  <span>View all your highlights here</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="highlights-list">
            <div className="highlights-header">
              <h2>
                {filteredHighlights.length} {filteredHighlights.length === 1 ? 'Highlight' : 'Highlights'}
                {searchTerm && ` matching "${searchTerm}"`}
              </h2>
            </div>

            {filteredHighlights.map((highlight) => (
              <div key={highlight.id} className="highlight-item">
                <div className="highlight-content">
                  <div
                    className="highlight-text"
                    style={{ background: '#fff59d' }}
                  >
                    "{highlight.text}"
                  </div>

                  {/* Reminder UI */}
                  <div style={{ marginBottom: 8 }}>
                    <label style={{ fontSize: 12, marginRight: 8 }}>Reminder:</label>
                    <input
                      type="datetime-local"
                      value={highlight.reminder || ''}
                      onChange={e => {
                        const updatedHighlights = highlights.map(h =>
                          h.id === highlight.id ? { ...h, reminder: e.target.value } : h
                        );
                        setHighlights(updatedHighlights);
                        chrome.storage.local.set({ highlights: updatedHighlights });
                      }}
                      style={{ fontSize: 12, borderRadius: 6, border: '1px solid #ccc', padding: '2px 6px' }}
                    />
                    {highlight.reminder && (
                      <span style={{ fontSize: 12, color: '#4caf50', marginLeft: 8 }}>
                        {new Date(highlight.reminder).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {highlight.summary && (
                    <div className="highlight-summary">
                      <div className="summary-header">
                        <span className="summary-icon">🤖</span>
                        <strong>AI Summary</strong>
                      </div>
                      <p>{highlight.summary}</p>
                    </div>
                  )}

                  <div className="highlight-meta">
                    <div className="highlight-source" onClick={() => openOriginalPage(highlight.url)}>
                      <span className="domain-icon">🌐</span>
                      <span className="domain-text">{getDomainFromUrl(highlight.url)}</span>
                      <span className="page-title">{highlight.title}</span>
                    </div>
                    <span className="highlight-date">
                      {formatDate(highlight.timestamp)}
                    </span>
                  </div>
                </div>

                <div className="highlight-actions">
                  {!highlight.summary && (
                    <button
                      className="action-btn summarize-btn"
                      onClick={() => summarizeHighlight(highlight)}
                      disabled={summarizing === highlight.id}
                      title="Generate AI summary"
                    >
                      {summarizing === highlight.id ? (
                        <span className="loading-dots">⏳</span>
                      ) : (
                        '🤖'
                      )}
                    </button>
                  )}
                  <button
                    className="action-btn delete-btn"
                    onClick={() => deleteHighlight(highlight.id)}
                    title="Delete highlight"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
