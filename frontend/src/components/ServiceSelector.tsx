import React from 'react';
import type { SupportedServiceId } from '../services/api';

interface ServiceSelectorProps {
  selectedService: SupportedServiceId | null;
  onSelectService: (serviceId: SupportedServiceId | null) => void;
  disabled?: boolean;
}

const SERVICE_OPTIONS: Array<{ id: SupportedServiceId | null; label: string }> = [
  { id: null, label: 'Auto-detect' },
  { id: 'nsp', label: 'Scholarship (NSP)' },
  { id: 'pan', label: 'PAN Services' },
  { id: 'passport', label: 'Passport Seva' },
];

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  selectedService,
  onSelectService,
  disabled = false,
}) => {
  return (
    <div className="service-bar">
      <span className="service-bar-label">Choose a service:</span>
      <div className="service-pills" role="group" aria-label="Choose government service">
        {SERVICE_OPTIONS.map((opt) => (
          <button
            key={opt.id || 'auto'}
            type="button"
            className={`service-pill-btn ${selectedService === opt.id ? 'active' : ''}`}
            onClick={() => onSelectService(opt.id)}
            disabled={disabled}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
};
