import React from 'react';
import type { SourceCitation } from '../services/api';
import type { UIStrings } from '../i18n';

interface SourceCardProps {
  source: SourceCitation;
  strings: UIStrings;
}

export const SourceCard: React.FC<SourceCardProps> = ({ source, strings }) => {
  return (
    <div className="source-citation-card">
      <div className="source-citation-meta">
        <span className="source-id-tag">{source.sourceId}</span>
        {source.verifiedAt && (
          <span className="source-verified-date">
            {strings.verifiedOn} {source.verifiedAt}
          </span>
        )}
      </div>
      <h5 className="source-citation-title">{source.title}</h5>
      <p className="source-citation-dept">{source.department}</p>
      {source.sourceSection && (
        <p className="source-citation-section">{source.sourceSection}</p>
      )}
      <a
        href={source.officialUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="source-external-link"
      >
        <span>{strings.openOfficialPortal}</span>
      </a>
    </div>
  );
};
