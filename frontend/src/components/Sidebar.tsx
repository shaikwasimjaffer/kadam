import React, { useEffect } from 'react';
import type { UIStrings } from '../i18n';

export interface CaseSummary {
  id: string;
  title: string;
  serviceId?: string | null;
}

interface SidebarProps {
  currentView: 'ask' | 'my-cases';
  onSelectView: (view: 'ask' | 'my-cases') => void;
  onNewCase: () => void;
  cases: CaseSummary[];
  activeCaseId: string | null;
  onSelectCase: (caseId: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  strings: UIStrings;
  disabled?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  onNewCase,
  cases,
  activeCaseId,
  onSelectCase,
  isOpenMobile,
  onCloseMobile,
  strings,
  disabled = false,
}) => {
  useEffect(() => {
    if (!isOpenMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  return (
    <>
      {/* Backdrop for mobile drawer */}
      {isOpenMobile && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={`kadam-sidebar ${isOpenMobile ? 'mobile-open' : ''}`} aria-label="Main Navigation">
        {/* Mobile close button */}
        <button
          type="button"
          className="sidebar-mobile-close-btn"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
        >
          ✕
        </button>

        {/* 1. Brand Header */}
        <div className="sidebar-brand-block">
          <div className="sidebar-brand-text">
            <h1 className="sidebar-brand-title">Kadam</h1>
          </div>
        </div>

        {/* 2. New Case Action */}
        <div className="sidebar-action-wrap">
          <button
            type="button"
            className="btn-sidebar-new-case"
            onClick={() => {
              onNewCase();
              onCloseMobile();
            }}
            disabled={disabled}
            aria-label={strings.newCase}
          >
            <span className="new-case-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </span>
            <span className="new-case-text">{strings.newCase}</span>
          </button>
        </div>

        {/* 3. Primary Navigation Items */}
        <nav className="sidebar-nav-menu" aria-label="Sections">
          <button
            type="button"
            className={`sidebar-nav-item ${currentView === 'my-cases' ? 'active' : ''}`}
            onClick={() => {
              onSelectView('my-cases');
              onCloseMobile();
            }}
            aria-current={currentView === 'my-cases' ? 'page' : undefined}
          >
            <span className="nav-icon" aria-hidden="true">
              {/* Folder/Binder icon */}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>
              </svg>
            </span>
            <span className="nav-label">{strings.navMyCases}</span>
          </button>
        </nav>

        {/* 4. Recent Conversations Section */}
        <div className="sidebar-recent-section">
          <h2 className="sidebar-recent-heading">{strings.recentConversations}</h2>
          
          <div className="sidebar-recent-list" role="list">
            {cases.length > 0 ? (
              cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`sidebar-conversation-item ${c.id === activeCaseId && currentView === 'ask' ? 'active-convo' : ''}`}
                  onClick={() => {
                    onSelectCase(c.id);
                    onCloseMobile();
                  }}
                  role="listitem"
                >
                  <span className="convo-bubble-icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                  </span>
                  <div className="convo-text-wrap">
                    <span className="convo-title" title={c.title}>
                      {c.title}
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <p className="sidebar-no-conversations">
                {strings.noRecentConversations}
              </p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
