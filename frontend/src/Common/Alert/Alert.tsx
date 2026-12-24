import React, { useEffect, useState, useCallback } from 'react';
import { FiCheckCircle, FiXCircle, FiAlertTriangle, FiInfo, FiX } from 'react-icons/fi';

type AlertType = 'success' | 'error' | 'warning' | 'info';

interface AlertProps {
  type?: AlertType;
  title: string;
  message: string;
  duration?: number;
  onClose: () => void;
}

const alertStyles: Record<AlertType, { color: string; icon: React.ReactNode }> = {
  success: { color: 'text-ok', icon: <FiCheckCircle size={18} /> },
  error: { color: 'text-bad', icon: <FiXCircle size={18} /> },
  warning: { color: 'text-bad', icon: <FiAlertTriangle size={18} /> },
  info: { color: 'text-info', icon: <FiInfo size={18} /> },
};

const Alert: React.FC<AlertProps> = ({ type = 'info', title, message, duration = 4, onClose }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const styles = alertStyles[type];

  const handleClose = useCallback(() => {
    setIsExiting(true);
    setTimeout(onClose, 300);
  }, [onClose]);

  useEffect(() => {
    const showTimer = requestAnimationFrame(() => setIsVisible(true));

    const dismissTimer = setTimeout(() => {
      handleClose();
    }, duration * 1000);

    return () => {
      cancelAnimationFrame(showTimer);
      clearTimeout(dismissTimer);
    };
  }, [duration, handleClose]);

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`fixed top-4 left-1/2 z-100 flex w-[92%] max-w-md -translate-x-1/2 items-start gap-3 border border-line-strong bg-card p-4 shadow-float transition-[opacity,translate] duration-300 ${
        isVisible && !isExiting ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
      }`}
    >
      <span className={`mt-px shrink-0 ${styles.color}`}>{styles.icon}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-ink-2">{message}</p>
      </div>
      <button type="button" aria-label="Dismiss" onClick={handleClose} className="icon-btn -my-2 -mr-2">
        <FiX size={16} />
      </button>
    </div>
  );
};

export default Alert;
