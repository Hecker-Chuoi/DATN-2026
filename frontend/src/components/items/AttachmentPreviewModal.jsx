import { useEffect, useId, useRef, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { workItemApi } from '../../api.js';
import { C } from '../ui/tokens.js';
import ModalShell from '../ui/modal.jsx';
import { Spinner, SecondaryButton } from '../ui/kit.jsx';
import { getPreviewKind, saveBlob } from '../../utils/attachmentFile.js';

/** z-index: trên modal công việc (50) và modal liên kết (60), dưới hộp xác nhận (10000). */
export const ATTACHMENT_PREVIEW_Z = 70;

const DOCX_CSS = `
  .ap-docx{position:absolute;inset:0;overflow:auto;background:#F4F4F7}
  .ap-docx .docx-wrapper{background:#F4F4F7 !important;padding:16px !important}
  .ap-docx .docx-wrapper > section.docx{box-shadow:none !important;border:1px solid ${C.border};margin-bottom:16px !important;max-width:none}
`;

function errorText(err) {
  const status = err?.status ?? err?.response?.status;
  if (status === 403) return 'Bạn không có quyền xem tệp này.';
  if (status === 404) return 'Không tìm thấy tệp (có thể đã bị xóa).';
  return 'Không thể tải nội dung tệp.';
}

/** Liên kết trong tài liệu: mở tab mới, chặn javascript:. */
function hardenLinks(root) {
  root.querySelectorAll('a').forEach((a) => {
    const href = (a.getAttribute('href') || '').trim().toLowerCase();
    if (href.startsWith('javascript:') || href.startsWith('data:') || href.startsWith('vbscript:')) {
      a.removeAttribute('href');
      return;
    }
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });
}

/**
 * Xem tệp đính kèm PDF / DOCX ngay trong ứng dụng.
 * Là một lớp modal riêng xếp trên modal công việc (ModalShell có ngăn xếp: Esc, bấm ra ngoài và
 * khoá cuộn chỉ tác động lớp trên cùng); đóng lại thì quay về đúng modal công việc đang mở.
 * Nội dung lấy qua axios (có token) thành Blob rồi render phía client, không lộ URL công khai.
 */
export default function AttachmentPreviewModal({ attachment, onClose }) {
  const titleId = useId();
  const kind = getPreviewKind(attachment?.fileName, attachment?.contentType);
  const docxRef = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState({ status: kind ? 'loading' : 'unsupported', url: null, message: '' });
  const [downloading, setDownloading] = useState(false);

  const attachmentId = attachment?.id;

  useEffect(() => {
    if (!kind || !attachmentId) return undefined;
    let cancelled = false;
    let objectUrl = null;
    const controller = new AbortController();
    const host = docxRef.current;

    (async () => {
      try {
        const raw = await workItemApi.downloadAttachment(attachmentId, { signal: controller.signal });
        if (cancelled) return;
        if (!(raw instanceof Blob)) throw new Error('Dữ liệu tệp không hợp lệ');

        if (kind === 'pdf') {
          // Ép đúng MIME để trình xem PDF của trình duyệt nhận diện, bất kể tệp lưu với contentType nào.
          objectUrl = URL.createObjectURL(new Blob([raw], { type: 'application/pdf' }));
          setView({ status: 'ready', url: objectUrl, message: '' });
        } else {
          const { renderAsync } = await import('docx-preview');
          if (cancelled || !host) return;
          host.replaceChildren();
          await renderAsync(raw, host, host, {
            className: 'docx',
            inWrapper: true,
            breakPages: true,
            useBase64URL: true,
            renderHeaders: true,
            renderFooters: true,
            renderFootnotes: true,
            renderEndnotes: true,
          });
          if (cancelled) return;
          hardenLinks(host);
          setView({ status: 'ready', url: null, message: '' });
        }
      } catch (err) {
        if (cancelled) return;
        setView({ status: 'error', url: null, message: kind === 'docx' && !err?.status && !err?.response ? 'Không đọc được tệp Word này.' : errorText(err) });
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      host?.replaceChildren();
    };
  }, [attachmentId, kind, attempt]);

  const retry = () => {
    setView({ status: 'loading', url: null, message: '' });
    setAttempt((n) => n + 1);
  };

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const blob = await workItemApi.downloadAttachment(attachment.id);
      saveBlob(blob, attachment.fileName);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setDownloading(false);
    }
  };

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 8px 8px 16px', minHeight: 48, borderBottom: `1px solid ${C.divider}`, flexShrink: 0 }}>
      <FileText size={16} color={C.muted} aria-hidden="true" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div id={titleId} title={attachment?.fileName} style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {attachment?.fileName}
        </div>
        <div style={{ fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {[attachment?.formattedFileSize, attachment?.uploaderName].filter(Boolean).join(' · ')}
        </div>
      </div>
      <SecondaryButton onClick={download} disabled={downloading}>
        {downloading ? <Spinner size={14} /> : <Download size={14} aria-hidden="true" />}
        Tải về
      </SecondaryButton>
      <button type="button" className="ms-x" aria-label="Đóng" onClick={onClose}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );

  const showStatus = view.status !== 'ready';

  return (
    <ModalShell
      labelledBy={titleId}
      header={header}
      size={1100}
      top="3vh"
      fill
      padded={false}
      onClose={onClose}
      zIndex={ATTACHMENT_PREVIEW_Z}
      bodyStyle={{ position: 'relative', overflow: 'hidden', background: view.status === 'ready' && kind === 'pdf' ? '#FFFFFF' : '#F4F4F7' }}
    >
      <style>{DOCX_CSS}</style>

      {kind === 'pdf' && view.url && (
        <iframe
          title={attachment.fileName}
          src={view.url}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, background: '#FFFFFF' }}
        />
      )}

      {/* Luôn có trong DOM để docx-preview có chỗ render; ẩn trong lúc tải */}
      <div
        ref={docxRef}
        className="ap-docx"
        style={{ display: kind === 'docx' && view.status === 'ready' ? 'block' : 'none' }}
        aria-label={attachment?.fileName}
      />

      {showStatus && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13, color: view.status === 'error' ? C.danger : C.muted }}>
          {view.status === 'loading' && (<><Spinner size={14} /><span>Đang tải…</span></>)}
          {view.status === 'error' && (
            <>
              <span role="alert">{view.message}</span>
              <button type="button" onClick={retry} style={{ border: 0, background: 'none', color: C.accent, cursor: 'pointer', fontSize: 13, padding: 0, fontFamily: 'inherit' }}>
                Thử lại
              </button>
            </>
          )}
          {view.status === 'unsupported' && <span>Chưa hỗ trợ xem trước định dạng này. Hãy bấm “Tải về”.</span>}
        </div>
      )}
    </ModalShell>
  );
}
