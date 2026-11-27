import React from 'react';
import type { GuidancePayload, SourceCitation, SupportedLanguage } from '../services/api';
import { GuidanceCard } from './GuidanceCard';
import { FollowUpQuestion } from './FollowUpQuestion';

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
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ item }) => {
  if (item.role === 'user') {
    return (
      <div className="chat-row user-row">
        <div className="user-bubble">
          <span className="bubble-role">You</span>
          <p className="bubble-text">{item.text}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-row assistant-row">
      <div className="assistant-wrapper">
        {item.guidance ? (
          <GuidanceCard
            guidance={item.guidance}
            sources={item.sources || []}
            language={item.language}
          />
        ) : (
          <FollowUpQuestion question={item.text} language={item.language} />
        )}
      </div>
    </div>
  );
};
