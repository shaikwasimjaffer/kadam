import React from 'react';
import type { GuidancePayload, SourceCitation, SupportedLanguage } from '../services/api';
import { SourceCard } from './SourceCard';
import { AudioPlayer } from './AudioPlayer';

interface GuidanceCardProps {
  guidance: GuidancePayload;
  sources: SourceCitation[];
  language: SupportedLanguage;
}

export const GuidanceCard: React.FC<GuidanceCardProps> = ({
  guidance,
  sources,
  language,
}) => {
  const spokenText = [
    guidance.answer,
    ...(guidance.officialFacts || []),
    ...guidance.steps.map((step, idx) => `${idx + 1}. ${step}`),
    guidance.followUpQuestion || '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`guidance-card status-${guidance.status}`}>
      <div className="guidance-card-top">
        <span className="guidance-badge">
          {guidance.status === 'unsupported'
            ? 'Limitation / Unsupported'
            : guidance.status === 'needs_clarification'
            ? 'Clarification Needed'
            : 'Official Source Guidance'}
        </span>
        <AudioPlayer text={spokenText} language={language} />
      </div>

      <p className="guidance-answer">{guidance.answer}</p>

      {guidance.officialFacts && guidance.officialFacts.length > 0 && (
        <div className="official-facts-box">
          <h4 className="official-facts-heading">Verified Official Facts</h4>
          <ul className="official-facts-list">
            {guidance.officialFacts.map((fact, index) => (
              <li key={index}>{fact}</li>
            ))}
          </ul>
        </div>
      )}

      {guidance.steps.length > 0 && (
        <div className="guidance-section">
          <h4 className="guidance-subheading">Recommended Next Steps</h4>
          <ol className="guidance-steps-list">
            {guidance.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {guidance.cautions.length > 0 && (
        <div className="cautions-box">
          <h4 className="cautions-heading">⚠️ Important Cautions</h4>
          <ul className="cautions-list">
            {guidance.cautions.map((caution, index) => (
              <li key={index}>{caution}</li>
            ))}
          </ul>
        </div>
      )}

      {sources.length > 0 && (
        <div className="guidance-section">
          <h4 className="guidance-subheading">
            Verified Official Sources (Supporting Evidence)
          </h4>
          <p className="sources-explain-note">
            Kadam retrieved the official department guidance below to support these steps. Open any link to verify directly.
          </p>
          <div className="sources-grid">
            {sources.map((source) => (
              <SourceCard key={source.sourceId} source={source} />
            ))}
          </div>
        </div>
      )}

      {guidance.followUpQuestion && (
        <div className="guidance-followup">
          <strong>Follow-up:</strong> {guidance.followUpQuestion}
        </div>
      )}
    </div>
  );
};
