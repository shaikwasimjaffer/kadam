import React from 'react';
import type { SourceCitation } from '../services/api';

interface SourceCardProps {
  source: SourceCitation;
}

export const SourceCard: React.FC<SourceCardProps> = ({ source }) => {
  return (
    <div className="source-card">
      <div className="source-meta">
        <span className="source-id-pill">{source.sourceId}</span>
        <span className="source-verified">Verified {source.verifiedAt}</span>
      </div>
      <h4 className="source-title">{source.title}</h4>
      <p className="source-department">{source.department}</p>
      {source.sourceSection && (
        <p className="source-section-label">Section: {source.sourceSection}</p>
      )}
      <a
        href={source.officialUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="source-link"
      >
        Open Official Portal ↗
      </a>
    </div>
  );
};
