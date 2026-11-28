import React from 'react';
import type { GuidancePayload, SourceCitation, SupportedLanguage } from '../services/api';
import type { UIStrings } from '../i18n';
import { GuidanceCard } from './GuidanceCard';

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
  if (item.role === 'user') {
    return (
      <div className="turn-container citizen-turn">
        <div className="turn-header">
          <span className="turn-role-pill citizen-role">{strings.roleUser}</span>
        </div>
        <div className="citizen-message-content">
          <p>{item.text}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="turn-container assistant-turn">
      <div className="turn-header">
        <span className="turn-role-pill assistant-role">{strings.roleKadam}</span>
      </div>
      <div className="assistant-message-content">
        {item.guidance ? (
          <GuidanceCard
            guidance={item.guidance}
            sources={item.sources || []}
            language={item.language}
            strings={strings}
          />
        ) : (
          <div className="guidance-document">
            <p className="guidance-explanation-text">{item.text}</p>
          </div>
        )}
      </div>
    </div>
  );
};
