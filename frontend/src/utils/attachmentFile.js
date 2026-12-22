/** Tiện ích cho tệp đính kèm: loại xem trước được và lưu Blob xuống máy. */

/** 'pdf' | 'docx' nếu xem trực tiếp được, ngược lại null (.doc nhị phân cũ không hỗ trợ). */
export function getPreviewKind(fileName = '', contentType = '') {
  const ext = String(fileName).split('.').pop()?.toLowerCase();
  const type = String(contentType || '').toLowerCase();
  if (ext === 'pdf' || type === 'application/pdf') return 'pdf';
  if (ext === 'docx' || type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  return null;
}

/** Lưu Blob thành tệp (không điều hướng khỏi trang). */
export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'tep-dinh-kem';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Để trình duyệt kịp bắt đầu tải rồi mới thu hồi
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
