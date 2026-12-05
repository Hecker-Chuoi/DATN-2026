export const PRIORITY_CONFIG = {
  HIGHEST: {
    key: 'HIGHEST',
    label: 'Khẩn cấp',
    subLabel: 'Chặn tiến độ',
    color: '#FFFFFF',
    bgColor: '#C81E1E',
  },
  HIGH: {
    key: 'HIGH',
    label: 'Cao',
    subLabel: 'Ưu tiên cao',
    color: '#9A3412',
    bgColor: '#FFE0C2',
  },
  MEDIUM: {
    key: 'MEDIUM',
    label: 'Trung bình',
    subLabel: 'Bình thường',
    color: '#854D0E',
    bgColor: '#FEF0B3',
  },
  LOW: {
    key: 'LOW',
    label: 'Thấp',
    subLabel: 'Ưu tiên thấp',
    color: '#166534',
    bgColor: '#DCFCE7',
  },
  LOWEST: {
    key: 'LOWEST',
    label: 'Rất thấp',
    subLabel: 'Không khẩn',
    color: '#475569',
    bgColor: '#EEF1F5',
  },
};

export const getPriorityConfig = (priority) => {
  if (!priority) return PRIORITY_CONFIG.MEDIUM;
  const key = String(priority).toUpperCase();
  return PRIORITY_CONFIG[key] || PRIORITY_CONFIG.MEDIUM;
};
