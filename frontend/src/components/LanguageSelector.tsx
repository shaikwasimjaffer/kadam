import React from 'react';
import type { SttLanguageMode, SupportedLanguage } from '../services/api';

interface LanguageSelectorProps {
  language: SupportedLanguage;
  sttMode: SttLanguageMode;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onSttModeChange: (mode: SttLanguageMode) => void;
  disabled?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  language,
  sttMode,
  onLanguageChange,
  onSttModeChange,
  disabled = false,
}) => {
  return (
    <div className="language-bar">
      <div className="lang-control">
        <label htmlFor="session-language">Assistant Language:</label>
        <div className="lang-toggle-group" role="group" aria-label="Assistant Language">
          <button
            type="button"
            className={`lang-btn ${language === 'en-IN' ? 'active' : ''}`}
            onClick={() => onLanguageChange('en-IN')}
            disabled={disabled}
          >
            English
          </button>
          <button
            type="button"
            className={`lang-btn ${language === 'te-IN' ? 'active' : ''}`}
            onClick={() => onLanguageChange('te-IN')}
            disabled={disabled}
          >
            తెలుగు (Telugu)
          </button>
        </div>
      </div>

      <div className="lang-control">
        <label htmlFor="stt-mode-select">Voice Detection:</label>
        <select
          id="stt-mode-select"
          className="lang-select"
          value={sttMode}
          onChange={(e) => onSttModeChange(e.target.value as SttLanguageMode)}
          disabled={disabled}
        >
          <option value="auto">Auto-detect (Saaras v4)</option>
          <option value="en-IN">Indian English (en-IN)</option>
          <option value="te-IN">Telugu (te-IN)</option>
        </select>
      </div>
    </div>
  );
};
