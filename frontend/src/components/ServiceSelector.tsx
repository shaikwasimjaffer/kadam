import React from 'react';
import type { SupportedServiceId } from '../services/api';
import type { UIStrings } from '../i18n';

interface ServiceSelectorProps {
  selectedService: SupportedServiceId | null;
  onSelectService: (serviceId: SupportedServiceId | null) => void;
  onCardClick?: (serviceId: SupportedServiceId, question: string) => void;
  disabled?: boolean;
  strings: UIStrings;
}

interface QuickAction {
  label: string;
  query: string;
}

interface ServiceHubData {
  id: SupportedServiceId;
  title: string;
  department: string;
  statusBadge: string;
  description: string;
  themeClass: string;
  icon: React.ReactNode;
  quickActions: QuickAction[];
}

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  selectedService,
  onSelectService,
  onCardClick,
  disabled = false,
  strings,
}) => {
  // Multilingual labels for quick-action chips based on current language
  const isHi = strings.welcomeHeading.includes('नमस्ते');
  const isTe = strings.welcomeHeading.includes('నమస్కారం');

  const hubs: ServiceHubData[] = [
    {
      id: 'pan',
      title: strings.servicePan,
      department: strings.panHubDept,
      statusBadge: strings.panHubStatus,
      description: strings.panHubDesc,
      themeClass: 'hub-theme-pan',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="2.5" />
          <line x1="15" y1="8" x2="17" y2="8" />
          <line x1="15" y1="12" x2="17" y2="12" />
          <line x1="7" y1="16" x2="17" y2="16" />
        </svg>
      ),
      quickActions: [
        {
          label: isHi ? 'पता / विवरण सुधार' : isTe ? 'చిరునామా దిద్దుబాటు' : 'Update Address / Details',
          query: 'How do I update my address or personal details on my PAN card?',
        },
        {
          label: isHi ? 'नाबालिग (18 वर्ष से कम)' : isTe ? 'మైనర్ పాన్ కార్డ్' : 'Minor PAN (Under 18)',
          query: 'How do I apply for a PAN card for a minor under 18 years of age?',
        },
        {
          label: isHi ? 'तत्काल 10-मिनट e-PAN' : isTe ? 'తక్షణ 10 నిమిషాల e-PAN' : 'Instant 10-Min e-PAN',
          query: 'How does instant e-PAN generation via Aadhaar work on the e-Filing portal?',
        },
        {
          label: isHi ? 'आधार-पैन लिंकिंग' : isTe ? 'ఆధార్-పాన్ లింకింగ్' : 'Aadhaar-PAN Linking',
          query: 'How do I link my PAN with Aadhaar and verify linkage status?',
        },
      ],
    },
    {
      id: 'passport',
      title: strings.servicePassport,
      department: strings.passportHubDept,
      statusBadge: strings.passportHubStatus,
      description: strings.passportHubDesc,
      themeClass: 'hub-theme-passport',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="2" width="16" height="20" rx="2.5" />
          <circle cx="12" cy="10" r="3.2" />
          <line x1="8" y1="17" x2="16" y2="17" />
          <line x1="10" y1="6" x2="14" y2="6" />
        </svg>
      ),
      quickActions: [
        {
          label: isHi ? 'नया पासपोर्ट आवेदन' : isTe ? 'కొత్త పాస్‌పోర్ట్ దశలు' : 'Fresh Passport Checklist',
          query: 'What are the required documents and steps to apply for a fresh passport?',
        },
        {
          label: isHi ? 'फाइल नंबर स्टेटस ट्रैक' : isTe ? 'ఫైల్ నంబర్ స్థితి ట్రాకింగ్' : 'Track File Number Status',
          query: 'How do I track my passport application status using my 15-digit file number?',
        },
        {
          label: isHi ? 'पुलिस सत्यापन (PV) लंबित' : isTe ? 'పోలీస్ వెరిఫికేషన్ పెండింగ్' : 'Police Verification Pending',
          query: 'My passport police verification is pending or report unclear. What should I do next?',
        },
        {
          label: isHi ? 'तत्काल योजना नियम' : isTe ? 'తత్కాల్ స్కీమ్ నిబంధనలు' : 'Tatkaal Scheme Rules',
          query: 'What are the eligibility criteria and documents required for Tatkaal passport processing?',
        },
      ],
    },
    {
      id: 'nsp',
      title: strings.serviceNsp,
      department: strings.nspHubDept,
      statusBadge: strings.nspHubStatus,
      description: strings.nspHubDesc,
      themeClass: 'hub-theme-scholarship',
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      ),
      quickActions: [
        {
          label: isHi ? 'डिफेक्टिव आवेदन सुधार' : isTe ? 'లోపభూయిష్ట దరఖాస్తు' : 'Fix Defective Application',
          query: 'My scholarship application was marked defective or rejected. How do I correct and resubmit it?',
        },
        {
          label: isHi ? 'INO / DNO सत्यापन विलंब' : isTe ? 'INO/DNO వెరిఫికేషన్ ఆలస్యం' : 'INO / DNO Verification Delay',
          query: 'My scholarship verification is delayed at the Institute (INO) or District (DNO) level. What are the official escalation steps?',
        },
        {
          label: isHi ? 'बायोमेट्रिक आधार e-KYC' : isTe ? 'బయోమెట్రిక్ e-KYC' : 'Biometric Aadhaar e-KYC',
          query: 'What is the mandatory biometric authentication e-KYC requirement for NSP scholarships?',
        },
        {
          label: isHi ? 'PFMS भुगतान स्थिति' : isTe ? 'PFMS చెల్లింపు ట్రాకింగ్' : 'PFMS Payment & Tracking',
          query: 'How do I check my scholarship payment disbursement status on PFMS?',
        },
      ],
    },
  ];

  const handleCardActivate = (id: SupportedServiceId, question: string) => {
    onSelectService(id);
    if (onCardClick) {
      onCardClick(id, question);
    }
  };

  return (
    <section className="portal-service-hubs-section" aria-label="Official Government Service Hubs">
      <div className="service-hubs-header-row">
        <div>
          <span className="hubs-eyebrow">OFFICIAL SERVICE HUBS</span>
          <h2 className="hubs-section-title">Verified Civic Services</h2>
        </div>
        <div className="hubs-trust-badge">
          <span className="trust-shield-icon" aria-hidden="true">🛡️</span>
          <span>{strings.portalOfficialBadge}</span>
        </div>
      </div>

      <div className="service-hubs-grid">
        {hubs.map((hub) => {
          const isSelected = selectedService === hub.id;
          return (
            <div
              key={hub.id}
              className={`service-hub-card ${hub.themeClass} ${isSelected ? 'active-hub' : ''}`}
            >
              {/* Department & Operational Status */}
              <div className="hub-top-meta">
                <span className="hub-dept-tag">{hub.department}</span>
                <span className="hub-live-pill" title={hub.statusBadge}>
                  <span className="hub-live-dot" aria-hidden="true" />
                  <span className="hub-live-label">{strings.portalLiveStatus}</span>
                </span>
              </div>

              {/* Hub Title and Icon */}
              <div className="hub-headline-row">
                <div className="hub-icon-container" aria-hidden="true">
                  {hub.icon}
                </div>
                <div className="hub-title-stack">
                  <h3 className="hub-title">{hub.title}</h3>
                  <span className="hub-sub-pill">{hub.statusBadge}</span>
                </div>
              </div>

              {/* Purpose-Driven Description */}
              <p className="hub-description">{hub.description}</p>

              {/* Quick Action Chips */}
              <div className="hub-actions-section">
                <span className="hub-actions-label">{strings.quickActionHeading}:</span>
                <div className="hub-chips-list">
                  {hub.quickActions.map((action, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="hub-action-chip"
                      onClick={() => handleCardActivate(hub.id, action.query)}
                      disabled={disabled}
                      title={action.query}
                    >
                      <span className="chip-bullet" aria-hidden="true">›</span>
                      <span className="chip-label">{action.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Card Footer Action */}
              <div className="hub-footer">
                <button
                  type="button"
                  className="btn-hub-primary"
                  onClick={() => handleCardActivate(hub.id, hub.title)}
                  disabled={disabled}
                  aria-label={`Open ${hub.title} guidance`}
                >
                  <span>{strings.openServiceDesk}</span>
                  <span className="hub-arrow" aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
