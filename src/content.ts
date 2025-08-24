// Content script for text selection and highlighting
import type { Highlight } from './types';

// Extend window interface for our global flag
declare global {
  interface Window {
    textHighlighterInitialized?: boolean;
  }
}

class TextHighlighter {
  private popup: HTMLElement | null = null;
  private selectedText: string = '';
  private selectionRange: Range | null = null;
  private isInitialized: boolean = false;

  constructor() {
    this.init();
    // Listen for highlight color changes in storage and refresh highlights
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.highlights) {
          // Remove previous highlights
          document.querySelectorAll('.text-highlighter-highlight').forEach(el => el.replaceWith(document.createTextNode(el.textContent || '')));
          // Reload highlights with new colors
          this.loadHighlights();
        }
      });
    }
  }

  private init() {
    // Ensure we don't initialize multiple times
    if (this.isInitialized) return;
    
    console.log('Text Highlighter: Initializing content script');
    
    // Listen for text selection with a small delay to ensure selection is complete
    document.addEventListener('mouseup', (event) => {
      setTimeout(() => this.handleTextSelection(event), 10);
    });
    
    document.addEventListener('keyup', (event) => {
      setTimeout(() => this.handleTextSelection(event), 10);
    });
    
    // Listen for clicks to hide popup
    document.addEventListener('click', this.handleDocumentClick.bind(this));
    
    // Load and display existing highlights
    this.loadHighlights();
    
    this.isInitialized = true;
    console.log('Text Highlighter: Content script initialized successfully');
  }

  private handleTextSelection(event: Event) {
    try {
      const selection = window.getSelection();
      
      console.log('Selection event:', {
        selection,
        rangeCount: selection?.rangeCount,
        isCollapsed: selection?.isCollapsed,
        text: selection?.toString()
      });
      
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        this.hidePopup();
        return;
      }

      const selectedText = selection.toString().trim();
      if (selectedText.length === 0 || selectedText.length < 3) {
        this.hidePopup();
        return;
      }

      console.log('Valid text selection detected:', selectedText);
      
      this.selectedText = selectedText;
      this.selectionRange = selection.getRangeAt(0).cloneRange();
      
      // Get mouse coordinates from the event or calculate from selection
      let mouseX = 0;
      let mouseY = 0;
      
      if (event instanceof MouseEvent) {
        mouseX = event.pageX;
        mouseY = event.pageY;
      } else {
        // For keyboard events, calculate position from selection
        const rect = this.selectionRange.getBoundingClientRect();
        mouseX = rect.left + window.pageXOffset;
        mouseY = rect.top + window.pageYOffset;
      }
      
      this.showPopup(mouseX, mouseY);
    } catch (error) {
      console.error('Error handling text selection:', error);
    }
  }

  private showPopup(x: number, y: number) {
    console.log('Showing popup at:', { x, y });
    this.hidePopup();

    const popup = document.createElement('div');
    popup.className = 'text-highlighter-popup';
    popup.innerHTML = `
      <div class="popup-content">
        <p class="popup-text">Save this highlight?</p>
        <div class="popup-buttons">
          <button class="save-btn" data-action="save">Save</button>
          <button class="cancel-btn" data-action="cancel">Cancel</button>
        </div>
      </div>
    `;

    // Position popup with better positioning logic
    popup.style.position = 'absolute';
    popup.style.left = `${Math.max(10, x + 10)}px`;
    popup.style.top = `${Math.max(10, y - 60)}px`;
    popup.style.zIndex = '999999';
    popup.style.pointerEvents = 'auto';

    // Add event listeners
    popup.addEventListener('click', this.handlePopupClick.bind(this));
    
    // Prevent the popup from being affected by page styles
    popup.style.fontFamily = 'Arial, sans-serif';
    popup.style.fontSize = '14px';
    popup.style.lineHeight = 'normal';

    document.body.appendChild(popup);
    this.popup = popup;
    
    console.log('Popup created and added to DOM');
  }

  private hidePopup() {
    if (this.popup) {
      console.log('Hiding popup');
      this.popup.remove();
      this.popup = null;
    }
  }

  private handlePopupClick(event: Event) {
    event.stopPropagation();
    event.preventDefault();
    
    const target = event.target as HTMLElement;
    const action = target.getAttribute('data-action');
    
    console.log('Popup button clicked:', action);

    if (action === 'save') {
      this.saveHighlight();
    } else if (action === 'cancel') {
      this.hidePopup();
      // Clear the selection
      window.getSelection()?.removeAllRanges();
    }
  }

  private handleDocumentClick(event: Event) {
    const target = event.target as HTMLElement;
    if (!target.closest('.text-highlighter-popup')) {
      this.hidePopup();
    }
  }

  private async saveHighlight() {
    if (!this.selectedText || !this.selectionRange) {
      console.error('No text selected or range available');
      return;
    }

    console.log('Saving highlight:', this.selectedText);

    // Default color for new highlight (no customization)
    const highlight = {
      id: Date.now().toString(),
      text: this.selectedText,
      url: window.location.href,
      title: document.title,
      timestamp: new Date().toISOString(),
      pageContext: this.getPageContext()
    };

    try {
      // Check if chrome.storage is available
      if (typeof chrome === 'undefined' || !chrome.storage) {
        console.error('Chrome storage API not available');
        this.showErrorMessage('Extension not properly loaded');
        return;
      }

      // Save to Chrome storage
      const result = await chrome.storage.local.get(['highlights']);
      const highlights = result.highlights || [];
      highlights.push(highlight);
      await chrome.storage.local.set({ highlights });

      console.log('Highlight saved successfully');

  // Only add the new highlight visually, do not remove previous highlights
  this.highlightTextWithContext(highlight.text, highlight.pageContext, highlight.id);

      this.hidePopup();

      // Clear the selection
      window.getSelection()?.removeAllRanges();

      // Show success message
      this.showSuccessMessage();
    } catch (error) {
      console.error('Error saving highlight:', error);
      this.showErrorMessage('Failed to save highlight');
    }
  }

  private getPageContext(): string {
    // Get surrounding text for context
    const range = this.selectionRange;
    if (!range) return '';

    const container = range.commonAncestorContainer;
    const textContent = container.textContent || '';
    const selectedText = range.toString();
    const startIndex = textContent.indexOf(selectedText);
    
    const contextStart = Math.max(0, startIndex - 100);
    const contextEnd = Math.min(textContent.length, startIndex + selectedText.length + 100);
    
    return textContent.substring(contextStart, contextEnd);
  }

  // ...existing code...

  // ...existing code...
  // Listen for highlight color changes in storage and refresh highlights
  // This will update highlights on the page when color is changed in popup

  private showSuccessMessage() {
    const message = document.createElement('div');
    message.className = 'text-highlighter-success';
    message.textContent = 'Highlight saved!';
    message.style.position = 'fixed';
    message.style.top = '20px';
    message.style.right = '20px';
    message.style.zIndex = '1000000';
    message.style.pointerEvents = 'none';
    
    document.body.appendChild(message);
    
    setTimeout(() => {
      if (message.parentNode) {
        message.remove();
      }
    }, 2000);
  }

  private showErrorMessage(text: string) {
    const message = document.createElement('div');
    message.className = 'text-highlighter-error';
    message.textContent = text;
    message.style.position = 'fixed';
    message.style.top = '20px';
    message.style.right = '20px';
    message.style.zIndex = '1000000';
    message.style.backgroundColor = '#f44336';
    message.style.color = 'white';
    message.style.padding = '12px 16px';
    message.style.borderRadius = '4px';
    message.style.fontFamily = 'Arial, sans-serif';
    message.style.fontSize = '14px';
    message.style.pointerEvents = 'none';
    
    document.body.appendChild(message);
    
    setTimeout(() => {
      if (message.parentNode) {
        message.remove();
      }
    }, 3000);
  }

  private async loadHighlights() {
    try {
      if (typeof chrome === 'undefined' || !chrome.storage) {
        console.log('Chrome storage not available, skipping highlight loading');
        return;
      }

      // Remove all previous highlights
      document.querySelectorAll('.text-highlighter-highlight').forEach(el => {
        const parent = el.parentNode;
        if (parent) {
          parent.replaceChild(document.createTextNode(el.textContent || ''), el);
        }
      });

      const result = await chrome.storage.local.get(['highlights']);
      const highlights = result.highlights || [];

      // Filter highlights for current page
      const pageHighlights = highlights.filter((h: Highlight) => h.url === window.location.href);

      console.log(`Loading ${pageHighlights.length} highlights for current page`);

      // Re-apply all highlights for the current page
      pageHighlights.forEach((highlight: Highlight) => {
        this.highlightTextWithContext(highlight.text, highlight.pageContext, highlight.id);
      });
    } catch (error) {
      console.error('Error loading highlights:', error);
    }
  }

  // Improved highlight function using context
  private highlightTextWithContext(text: string, context: string, id?: string) {
    try {
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        null
      );

      let node;
      while ((node = walker.nextNode())) {
        const textNode = node as Text;
        const content = textNode.textContent || '';
        // Use context to match more robustly
        if (content.includes(text) && context && content.includes(context)) {
          const parent = textNode.parentNode;
          if (parent && parent.nodeType === Node.ELEMENT_NODE) {
            const parentElement = parent as Element;
            if (!parentElement.classList.contains('text-highlighter-highlight')) {
              // Fixed color, no customization
              const highlighted = content.replace(
                text,
                `<span class="text-highlighter-highlight" style="background-color: #fff59d; color: #000; padding: 2px 0; border-radius: 2px;" data-highlight-id="${id || ''}">${text}</span>`
              );

              const wrapper = document.createElement('div');
              wrapper.innerHTML = highlighted;

              while (wrapper.firstChild) {
                parent.insertBefore(wrapper.firstChild, textNode);
              }

              parent.removeChild(textNode);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error highlighting text in page (context):', error);
    }
  }
  // ...existing code...
}

// Initialize the highlighter when the page loads
console.log('Text Highlighter: Content script loaded');

function initializeHighlighter() {
  // Make sure we only initialize once
  if (window.textHighlighterInitialized) {
    console.log('Text Highlighter: Already initialized');
    return;
  }
  
  try {
    new TextHighlighter();
    window.textHighlighterInitialized = true;
  } catch (error) {
    console.error('Error initializing Text Highlighter:', error);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeHighlighter);
} else {
  initializeHighlighter();
}
