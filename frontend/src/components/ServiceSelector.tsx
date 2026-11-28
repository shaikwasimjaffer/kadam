import React from 'react';
import type { SupportedServiceId } from '../services/api';
import type { UIStrings } from '../i18n';

interface ServiceSelectorProps {
  selectedService: SupportedServiceId | null;
  onSelectService: (serviceId: SupportedServiceId | null) => void;
  disabled?: boolean;
  strings: UIStrings;
}

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  selectedService,
  onSelectService,
  disabled = false,
  strings,
}) => {
  const options: Array<{ id: SupportedServiceId | null; label: string }> = [
    { id: null, label: strings.serviceAuto },
    { id: 'nsp', label: strings.serviceNsp },
    { id: 'pan', label: strings.servicePan },
    { id: 'passport', label: strings.servicePassport },
  ];

  return (
    <div className="service-nav-bar" aria-label="Select service">
      <span className="service-nav-label">{strings.servicesLabel}</span>
      <div className="service-pill-group" role="group">
        {options.map((opt) => {
          const isSelected = selectedService === opt.id;
          return (
            <button
              key={opt.id || 'all'}
              type="button"
              className={`service-chip ${isSelected ? 'active' : ''}`}
              onClick={() => onSelectService(opt.id)}
              disabled={disabled}
              aria-pressed={isSelected}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
