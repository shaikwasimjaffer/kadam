import React from 'react';
import type { SupportedLanguage } from '../services/api';
import { AudioPlayer } from './AudioPlayer';

interface FollowUpQuestionProps {
  question: string;
  language: SupportedLanguage;
}

export const FollowUpQuestion: React.FC<FollowUpQuestionProps> = ({
  question,
  language,
}) => {
  return (
    <div className="followup-card">
      <div className="followup-header">
        <span className="followup-pill">Kadam Follow-Up Question</span>
        <AudioPlayer
          text={question}
          language={language}
          label={language === 'te-IN' ? '🔊 వినండి' : '🔊 Listen'}
        />
      </div>
      <p className="followup-text">{question}</p>
    </div>
  );
};
