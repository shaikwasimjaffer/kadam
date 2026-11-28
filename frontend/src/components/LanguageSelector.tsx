import React from 'react';
import type { SupportedLanguage } from '../services/api';

interface LanguageSelectorProps {
  currentLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  disabled?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  currentLanguage,
  onLanguageChange,
  disabled = false,
}) => {
  return (
    <div className="header-lang-switcher" role="group" aria-label="Interface Language">
      <button
        type="button"
        className={`lang-pill-btn ${currentLanguage === 'en-IN' ? 'active' : ''}`}
        onClick={() => onLanguageChange('en-IN')}
        disabled={disabled}
        aria-pressed={currentLanguage === 'en-IN'}
      >
        English
      </button>
      <button
        type="button"
        className={`lang-pill-btn ${currentLanguage === 'te-IN' ? 'active' : ''}`}
        onClick={() => onLanguageChange('te-IN')}
        disabled={disabled}
        aria-pressed={currentLanguage === 'te-IN'}
      >
        తెలుగు
      </button>
      <button
        type="button"
        className={`lang-pill-btn ${currentLanguage === 'hi-IN' ? 'active' : ''}`}
        onClick={() => onLanguageChange('hi-IN')}
        disabled={disabled}
        aria-pressed={currentLanguage === 'hi-IN'}
      >
        हिन्दी
      </button>
    </div>
  );
};
