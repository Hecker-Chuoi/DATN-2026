import React from 'react';
import { AlertTriangle, Info, AlertCircle, X } from 'lucide-react';
import { useModalBackdrop } from '../../hooks/useModalBackdrop.js';
 
export default function ConfirmModal({
  isOpen,
  title = 'Xác nhận',
  message = 'Bạn có chắc chắn muốn thực hiện hành động này?',
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
  type = 'danger', // 'danger' | 'warning' | 'info'
  onConfirm,
  onCancel,
  loading = false
}) {
  const backdropProps = useModalBackdrop(onCancel);

  if (!isOpen) return null;
 
  // Determine color theme based on modal type
  const themeColors = {
    danger: {
      bg: '#FDF6F5',
      text: '#B42318',
      btnBg: '#B42318',
      btnHover: '#B42318',
      icon: <AlertTriangle size={20} />
    },
    warning: {
      bg: '#FFF7ED',
      text: '#EA580C',
      btnBg: '#F97316',
      btnHover: '#EA580C',
      icon: <AlertCircle size={20} />
    },
    info: {
      bg: '#F4F5FB',
      text: '#2563EB',
      btnBg: '#3B82F6',
      btnHover: '#2563EB',
      icon: <Info size={20} />
    }
  };
 
  const currentTheme = themeColors[type] || themeColors.info;
 
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(20, 20, 26, 0.32)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: 20,
        animation: 'fadeIn 0.15s ease-out'
      }}
      {...backdropProps}
    >
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleUp {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}</style>
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          backgroundColor: '#FFFFFF',
          borderRadius: 16,
          boxShadow: 'none',
          border: '1px solid #E6E6EA',
          overflow: 'hidden',
          animation: 'scaleUp 0.15s ease-out'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px 8px 20px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: currentTheme.bg,
                color: currentTheme.text,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {currentTheme.icon}
            </div>
            <h2 style={{ fontSize: 17, fontWeight: 600, color: '#1B1B1F', margin: 0 }}>
              {title}
            </h2>
          </div>
 
          <button
            onClick={onCancel}
            style={{
              background: 'none',
              border: 'none',
              color: '#6B6F76',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.15s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F0F0F3'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <X size={18} />
          </button>
        </div>
 
        {/* Message body */}
        <div style={{ padding: '0 20px 20px 20px', marginTop: 8 }}>
          <p style={{ fontSize: 14, color: '#3C3F45', lineHeight: 1.5, margin: 0 }}>
            {message}
          </p>
        </div>
 
        {/* Footer actions */}
        <div
          style={{
            padding: '14px 20px',
            backgroundColor: '#FAFAFB',
            borderTop: '1px solid #F0F0F3',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
          }}
        >
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: '1px solid #DCDCE1',
              backgroundColor: '#FFFFFF',
              color: '#3C3F45',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#6B6F76';
              e.currentTarget.style.backgroundColor = '#FAFAFB';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#DCDCE1';
              e.currentTarget.style.backgroundColor = '#FFFFFF';
            }}
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            style={{
              padding: '8px 18px',
              borderRadius: 8,
              border: 'none',
              backgroundColor: currentTheme.btnBg,
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = currentTheme.btnHover}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = currentTheme.btnBg}
          >
            {loading ? 'Đang xử lý...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
