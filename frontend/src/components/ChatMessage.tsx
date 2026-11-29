import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import type { GuidancePayload, SourceCitation, SupportedLanguage } from '../services/api';
import { STRINGS, type UIStrings } from '../i18n';
import { GuidanceCard } from './GuidanceCard';
import { AudioPlayer } from './AudioPlayer';

export interface ConversationItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: SupportedLanguage;
  state?: string;
  guidance?: GuidancePayload | null;
  sources?: SourceCitation[];
}

interface ChatMessageProps {
  item: ConversationItem;
  strings: UIStrings;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ item, strings }) => {
  // Use strings matching the turn's actual language if available
  const itemStrings = STRINGS[item.language] || strings;
  const [copied, setCopied] = useState(false);

  const spokenText = (() => {
    if (item.guidance) {
      const parts: string[] = [];
      if (item.guidance.answer) {
        parts.push(item.guidance.answer.trim());
      }
      if (item.guidance.steps && item.guidance.steps.length > 0) {
        const allSteps = item.guidance.steps
          .map((s, idx) => `Step ${idx + 1}: ${s}`)
          .join('. ');
        parts.push(allSteps);
      }
      if (item.guidance.followUpQuestion) {
        parts.push(item.guidance.followUpQuestion.trim());
      }
      const combined = parts.filter(Boolean).join(' ');
      return combined.length > 2000 ? combined.slice(0, 1997) + '...' : combined;
    }
    const raw = item.text || '';
    return raw.length > 2000 ? raw.slice(0, 1997) + '...' : raw;
  })();

  const handleCopy = () => {
    const textToCopy = item.guidance?.answer || item.text;
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  if (item.role === 'user') {
    return (
      <div className="turn-container citizen-turn">
        <div className="citizen-message-content">
          <p>{item.text}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="turn-container assistant-turn">
      <div className="assistant-message-content">
        {item.guidance ? (
          <GuidanceCard
            guidance={item.guidance}
            sources={item.sources || []}
            language={item.language}
            strings={itemStrings}
          />
        ) : (
          <div className="guidance-document">
            <p className="guidance-explanation-text">{item.text}</p>
          </div>
        )}
      </div>
      <div className="assistant-message-actions">
        <button
          type="button"
          className={`msg-action-icon-btn ${copied ? 'active' : ''}`}
          onClick={handleCopy}
          aria-label="Copy response"
          title="Copy"
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
        </button>
        <AudioPlayer
          text={spokenText}
          language={item.language}
          strings={itemStrings}
          variant="icon"
        />
      </div>
    </div>
  );
};
