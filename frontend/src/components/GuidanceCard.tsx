import React from 'react';
import type { GuidancePayload, SourceCitation, SupportedLanguage } from '../services/api';
import type { UIStrings } from '../i18n';
import { SourceCard } from './SourceCard';
import { AudioPlayer } from './AudioPlayer';

interface GuidanceCardProps {
  guidance: GuidancePayload;
  sources: SourceCitation[];
  language: SupportedLanguage;
  strings: UIStrings;
}

export const GuidanceCard: React.FC<GuidanceCardProps> = ({
  guidance,
  sources,
  language,
  strings,
}) => {
  // Construct spoken text for audio playback
  const spokenText = [
    guidance.answer,
    ...(guidance.officialFacts || []),
    ...guidance.steps.map((step, idx) => `${idx + 1}. ${step}`),
    ...(guidance.cautions || []),
    guidance.followUpQuestion || '',
  ]
    .filter(Boolean)
    .join(' ');

  // Organize checks: combine officialFacts and cautions if present
  const checkItems = [
    ...(guidance.officialFacts || []),
    ...(guidance.cautions || []),
  ];

  return (
    <article className="guidance-document" aria-label="Official guidance">
      {/* Top Header with Listen Action */}
      <div className="guidance-top-row">
        <span className="desk-guidance-badge">
          {guidance.status === 'unsupported'
            ? 'Note / Scope Notice'
            : guidance.status === 'needs_clarification'
            ? 'Information Needed'
            : 'Verified Guidance'}
        </span>
        <AudioPlayer text={spokenText} language={language} strings={strings} />
      </div>

      {/* Section 1: What this means */}
      {guidance.answer && (
        <section className="guidance-section-block">
          <h4 className="section-title">{strings.whatThisMeans}</h4>
          <p className="guidance-explanation-text">{guidance.answer}</p>
        </section>
      )}

      {/* Section 2: What you should check */}
      {checkItems.length > 0 && (
        <section className="guidance-section-block">
          <h4 className="section-title">{strings.whatYouShouldCheck}</h4>
          <ul className="guidance-checklist">
            {checkItems.map((item, index) => (
              <li key={index} className="checklist-item">
                <span className="check-bullet" aria-hidden="true">•</span>
                <span className="check-content">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Section 3: Your next step */}
      {(guidance.steps.length > 0 || guidance.followUpQuestion) && (
        <section className="guidance-section-block">
          <h4 className="section-title">{strings.yourNextStep}</h4>
          {guidance.steps.length > 0 && (
            <ol className="guidance-step-list">
              {guidance.steps.map((step, index) => (
                <li key={index} className="step-item">
                  <span className="step-number" aria-hidden="true">{index + 1}</span>
                  <span className="step-content">{step}</span>
                </li>
              ))}
            </ol>
          )}
          {guidance.followUpQuestion && (
            <div className="guidance-followup-box">
              <strong className="followup-label">Follow-up clarification:</strong>{' '}
              <span>{guidance.followUpQuestion}</span>
            </div>
          )}
        </section>
      )}

      {/* Section 4: Official sources */}
      {sources && sources.length > 0 && (
        <section className="guidance-section-block sources-section">
          <h4 className="section-title">{strings.officialSources}</h4>
          <p className="sources-disclaimer">{strings.officialSourcesSubtext}</p>
          <div className="sources-card-grid">
            {sources.map((source) => (
              <SourceCard key={source.sourceId} source={source} strings={strings} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
