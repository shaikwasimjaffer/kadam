import React from 'react';
import type { SupportedLanguage } from '../services/api';
import { STRINGS, type UIStrings } from '../i18n';
import { AudioPlayer } from './AudioPlayer';

interface FollowUpQuestionProps {
  question: string;
  language: SupportedLanguage;
  strings?: UIStrings;
}

export const FollowUpQuestion: React.FC<FollowUpQuestionProps> = ({
  question,
  language,
  strings = STRINGS[language],
}) => {
  return (
    <div className="guidance-document" role="region" aria-label="Follow-up question">
      <div className="guidance-top-row">
        <span className="desk-guidance-badge">{strings.badgeInformationNeeded}</span>
        <AudioPlayer
          text={question}
          language={language}
          strings={strings}
        />
      </div>
      <div className="guidance-section-block">
        <h4 className="section-title">{strings.whatYouShouldCheck}</h4>
        <p className="guidance-explanation-text">{question}</p>
      </div>
    </div>
  );
};
