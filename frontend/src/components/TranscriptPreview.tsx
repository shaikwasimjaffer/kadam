import React from 'react';
import type { UIStrings } from '../i18n';

interface TranscriptPreviewProps {
  transcript: string;
  detectedLanguage: string;
  languageCode: string;
  languageProbability: number;
  disabled?: boolean;
  strings: UIStrings;
  onChange: (updatedText: string) => void;
  onConfirmSend: () => void;
  onDiscard: () => void;
}

export const TranscriptPreview: React.FC<TranscriptPreviewProps> = ({
  transcript,
  detectedLanguage,
  languageCode,
  disabled = false,
  strings,
  onChange,
  onConfirmSend,
  onDiscard,
}) => {
  return (
    <div className="transcript-confirm-card" role="region" aria-label="Confirm spoken message">
      <div className="transcript-confirm-header">
        <div className="transcript-titles">
          <h3 className="transcript-title">{strings.reviewTranscriptTitle}</h3>
          <p className="transcript-subtitle">{strings.reviewTranscriptSubtitle}</p>
        </div>
        <span className="transcript-lang-badge">
          {detectedLanguage ||
            (languageCode === 'hi-IN'
              ? strings.languageHi
              : languageCode === 'te-IN'
              ? strings.languageTe
              : strings.languageEn)}
        </span>
      </div>

      <label htmlFor="transcript-input" className="visually-hidden">
        Edit transcribed message
      </label>
      <textarea
        id="transcript-input"
        className="transcript-edit-area"
        rows={3}
        value={transcript}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />

      <div className="transcript-actions-bar">
        <button
          type="button"
          className="btn-transcript-discard"
          onClick={onDiscard}
          disabled={disabled}
        >
          {strings.discard}
        </button>
        <button
          type="button"
          className="btn-transcript-confirm"
          onClick={onConfirmSend}
          disabled={disabled || transcript.trim().length === 0}
        >
          {strings.confirmAndSend}
        </button>
      </div>
    </div>
  );
};
