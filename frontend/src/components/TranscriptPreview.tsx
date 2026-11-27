import React from 'react';

interface TranscriptPreviewProps {
  transcript: string;
  detectedLanguage: string;
  languageCode: string;
  languageProbability: number;
  disabled?: boolean;
  onChange: (updatedText: string) => void;
  onConfirmSend: () => void;
  onDiscard: () => void;
}

export const TranscriptPreview: React.FC<TranscriptPreviewProps> = ({
  transcript,
  detectedLanguage,
  languageCode,
  languageProbability,
  disabled = false,
  onChange,
  onConfirmSend,
  onDiscard,
}) => {
  return (
    <div className="transcript-review-card">
      <div className="transcript-review-header">
        <div>
          <span className="review-title">Review &amp; Confirm Transcript</span>
          <p className="review-subtitle">
            Please verify or edit your spoken words before sending to Kadam.
          </p>
        </div>
        <div className="meta-badges">
          <span className="badge-lang">
            {detectedLanguage} ({languageCode})
          </span>
          {typeof languageProbability === 'number' && (
            <span
              className="badge-confidence"
              title="Provider-reported language detection probability (not a word accuracy score)"
            >
              Language probability: {(languageProbability * 100).toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <textarea
        className="transcript-edit-box"
        rows={3}
        value={transcript}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label="Edit transcribed message"
      />

      <div className="transcript-review-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onDiscard}
          disabled={disabled}
        >
          Discard
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onConfirmSend}
          disabled={disabled || transcript.trim().length === 0}
        >
          Confirm &amp; Send to Kadam →
        </button>
      </div>
    </div>
  );
};
