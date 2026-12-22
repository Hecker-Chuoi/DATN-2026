import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Share2,
  Bookmark,
  CheckSquare,
  AlertCircle,
  CircleDot,
  GitCommitHorizontal,
  ChevronDown,
  Plus,
  Clock,
  Calendar,
  Layers,
  Sparkles,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Equal,
  MessageSquare,
  History,
  FileText,
  User,
  Paperclip,
  UploadCloud,
  Download,
  Trash2,
  Edit2,
  Link2,
  ExternalLink,
  Image as ImageIcon,
  FileArchive,
  Code as CodeIcon,
  Search,
  Check,
  AlertTriangle,
  Lock,
  HelpCircle,
  Eye
} from 'lucide-react';
import toast from 'react-hot-toast';
import { workItemApi, sprintApi, getUserKeycloakId } from '../../api.js';
import { useProjectPermission } from '../../hooks/useProjectPermission.js';
import MemberSelect from '../common/MemberSelect.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import StoryPointsPicker from '../common/StoryPointsPicker.jsx';
import { childBudget, checkChildPoints, childBudgetHint, sumSubtaskPoints, formatPoints } from '../../utils/storyPointBudget.js';
import StoryPointsHelpTooltip from '../common/StoryPointsHelpTooltip.jsx';
import ResolveSubtasksModal from '../modals/ResolveSubtasksModal.jsx';
import CompletionPendingPanel from './CompletionPendingPanel.jsx';
import DevelopmentPanel from '../github/DevelopmentPanel.jsx';
import { getPriorityConfig, PRIORITY_CONFIG } from '../../utils/priorityConfig.js';
import PriorityBadge from '../ui/PriorityBadge.jsx';
import { getStatusDisplayName, getTypeDisplayName } from '../../constants/workConstants.js';
import ModalShell, { ModalFooter, Field } from '../ui/modal.jsx';
import { PrimaryButton, SecondaryButton } from '../ui/kit.jsx';
import MentionTextarea from '../common/MentionTextarea.jsx';
import ConfirmModal from '../modals/ConfirmModal.jsx';
import { getAvatarColor, getInitials } from '../../utils/avatarColor.js';
import SegmentedTabs from '../common/SegmentedTabs.jsx';
import { renderMentions } from '../../utils/mentions.jsx';
import AttachmentPreviewModal from './AttachmentPreviewModal.jsx';
import { getPreviewKind, saveBlob } from '../../utils/attachmentFile.js';
import { subscribeWorkItem } from '../../realtime/workItemSocket.js';

/** Mỗi luồng hiện sẵn N phản hồi gần nhất, còn lại bấm "Xem thêm". */
const VISIBLE_REPLIES = 3;

const TYPE_ICONS = {
  EPIC: { icon: Bookmark, color: '#6554C0', label: 'Hạng mục lớn' },
  STORY: { icon: Bookmark, color: '#36B37E', label: 'Yêu cầu' },
  TASK: { icon: CheckSquare, color: '#2563EB', label: 'Công việc' },
  BUG: { icon: CircleDot, color: '#B42318', label: 'Sự cố' },
  SUBTASK: { icon: GitCommitHorizontal, color: '#2563EB', label: 'Công việc con' },
};

// Loại liên kết + mô tả ngắn (khớp hành vi backend WorkItemLinkServiceImpl / WorkflowEngineServiceImpl)
const LINK_TYPE_OPTIONS = [
  {
    value: 'BLOCKS',
    label: 'Chặn tiến độ của',
    desc: 'Công việc này phải xong trước thì công việc được chọn mới chuyển được sang Đang thực hiện / Hoàn thành.',
  },
  {
    value: 'RELATES_TO',
    label: 'Có liên quan đến',
    desc: 'Chỉ để tham chiếu qua lại, không ràng buộc trạng thái.',
  },
  {
    value: 'DUPLICATES',
    label: 'Trùng lặp với',
    desc: 'Công việc này trùng với công việc được chọn và sẽ được tự động đóng (kết quả: Trùng lặp).',
    warning: true,
  },
  {
    value: 'CAUSES',
    label: 'Gây ra / Nguyên nhân của',
    desc: 'Công việc này là nguyên nhân sinh ra công việc được chọn (vd: một thay đổi gây ra lỗi). Dùng để truy vết, không chặn trạng thái.',
  },
];

const isEpicItem = (it) => it?.hierarchyLevel === 1 || it?.typeCode === 'EPIC';

/**
 * Liên kết "chặn" (blocker chặn blocked) có làm blocked kẹt vì giai đoạn không?
 * Việc trong giai đoạn chưa bắt đầu (FUTURE) chưa đổi được trạng thái, nên blocker ở giai đoạn đó
 * chưa thể xong kịp nếu blocked nằm ở giai đoạn đang chạy hoặc giai đoạn bắt đầu trước.
 * Khớp SprintSequence.blockerStartsTooLate ở backend (backend còn xét ngày tạo khi trùng ngày bắt đầu).
 */
function blockerStartsTooLate(blocker, blocked) {
  if (!blocker?.sprintId || !blocked?.sprintId || blocker.sprintId === blocked.sprintId) return false;
  if (blocker.sprintState !== 'FUTURE') return false;
  if (blocked.sprintState === 'ACTIVE') return true;
  if (blocked.sprintState !== 'FUTURE' || !blocked.sprintStartDate) return false;
  if (!blocker.sprintStartDate) return true;
  return new Date(blocked.sprintStartDate) < new Date(blocker.sprintStartDate);
}

export default function WorkItemDetailModal({ itemId: initialItemId, isOpen, onClose, onItemUpdated, members = [], sprints = [], canManageSprint = true, focusCommentId = null }) {
  // Hộp xác nhận thay cho window.confirm: askConfirm trả về Promise<boolean>.
  const [confirmReq, setConfirmReq] = useState(null);
  const askConfirm = (opts) => new Promise((resolve) => setConfirmReq({ ...opts, resolve }));
  const closeConfirm = (value) => {
    confirmReq?.resolve(value);
    setConfirmReq(null);
  };
  const [currentId, setCurrentId] = useState(initialItemId);
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('comments'); // 'comments' | 'history' | 'attachments'

  // Phân quyền màn hình: chỉ ẩn/vô hiệu nút; backend vẫn kiểm tra lại (xem docs 12_WORK_AUTHZ_PRESENTATION mục 4.5)
  const { can } = useProjectPermission(item?.projectId);
  const myId = getUserKeycloakId();
  const canEdit = can('ISSUE_EDIT');
  const canAssign = can('ISSUE_ASSIGN');
  const canDeleteItem = can('ISSUE_DELETE');
  const canTransition = can('ISSUE_TRANSITION');
  const statusLockText = !canTransition ? 'Bạn không có quyền chuyển trạng thái' : item?.statusLockReason;
  const statusLocked = Boolean(statusLockText);
  const canCreateSubtask = can('ISSUE_CREATE');
  const canComment = can('COMMENT_CREATE');
  const canEditComment = (c) => c?.authorId === myId && can('COMMENT_EDIT_OWN');
  const canDeleteComment = (c) => can('COMMENT_DELETE_ALL') || (c?.authorId === myId && can('COMMENT_DELETE_OWN'));
  const canDeleteAttachment = (a) => can('ATTACHMENT_DELETE_ALL') || (a?.uploadedBy === myId && can('ATTACHMENT_DELETE_OWN'));

  // Inline edit state
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showPriorityDropdown, setShowPriorityDropdown] = useState(false);
  const [showResolveSubtasksModal, setShowResolveSubtasksModal] = useState(false);
  const [pendingTransitionId, setPendingTransitionId] = useState(null);
  const [isResolvingSubtasks, setIsResolvingSubtasks] = useState(false);
  // "Tạm hoàn thành" (chờ Admin dự án xác nhận)
  const [completionBusy, setCompletionBusy] = useState(false);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Collaboration state
  const [comments, setComments] = useState([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [replyParentId, setReplyParentId] = useState(null);
  const [replyDraft, setReplyDraft] = useState('');
  // Phản hồi đang trả lời (bình luận gốc hoặc một phản hồi trong luồng); server gom về bình luận gốc
  const [replyTarget, setReplyTarget] = useState(null);
  const [expandedThreads, setExpandedThreads] = useState({});
  const [liveConnected, setLiveConnected] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentDraft, setEditingCommentDraft] = useState('');

  const [attachments, setAttachments] = useState([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const fileInputRef = useRef(null);
  // Tệp đang xem trước (lớp modal riêng trên modal công việc); gắn kèm id công việc để tự ẩn khi chuyển sang công việc khác
  const [previewAtt, setPreviewAtt] = useState(null);
  const [downloadingAttId, setDownloadingAttId] = useState(null);

  const [links, setLinks] = useState([]);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkRelationType, setLinkRelationType] = useState('RELATES_TO');
  const [showLinkTypeHelp, setShowLinkTypeHelp] = useState(false);
  const [linkSearchQuery, setLinkSearchQuery] = useState('');
  const [linkSearchResults, setLinkSearchResults] = useState([]);
  const [selectedTargetItem, setSelectedTargetItem] = useState(null);
  const [isSearchingLinks, setIsSearchingLinks] = useState(false);
  const linkSearchSeqRef = useRef(0); // bỏ kết quả của lần gõ cũ trả về muộn
  const linkSearchTimerRef = useRef(null); // chờ ngừng gõ rồi mới gọi API
  useEffect(() => () => clearTimeout(linkSearchTimerRef.current), []);
  const [isCreatingLink, setIsCreatingLink] = useState(false);

  const [changelogs, setChangelogs] = useState([]);

  useEffect(() => {
    setCurrentId(initialItemId);
  }, [initialItemId]);

  // Mở từ thông báo bình luận (?comment=): chuyển sang tab Bình luận, cuộn tới và làm nổi bình luận đó
  const [prevFocusCommentId, setPrevFocusCommentId] = useState(null);
  if (focusCommentId !== prevFocusCommentId) {
    setPrevFocusCommentId(focusCommentId);
    if (focusCommentId) setActiveTab('comments');
  }
  const focusDoneRef = useRef(null);
  useEffect(() => {
    if (!isOpen) {
      focusDoneRef.current = null;
      return;
    }
    if (!focusCommentId || focusDoneRef.current === focusCommentId || activeTab !== 'comments') return;
    const el = document.getElementById(`comment-${focusCommentId}`);
    if (!el) return;
    focusDoneRef.current = focusCommentId;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const prev = { boxShadow: el.style.boxShadow, backgroundColor: el.style.backgroundColor, transition: el.style.transition };
    el.style.transition = 'box-shadow 0.4s ease, background-color 0.4s ease';
    el.style.boxShadow = '0 0 0 2px #B45309';
    el.style.backgroundColor = '#F4F4F7';
    setTimeout(() => {
      el.style.boxShadow = prev.boxShadow;
      el.style.backgroundColor = prev.backgroundColor;
      setTimeout(() => { el.style.transition = prev.transition; }, 450);
    }, 2600);
  }, [isOpen, focusCommentId, comments, activeTab]);

  const fetchDetail = async (idToFetch = currentId) => {
    if (!idToFetch) return;
    try {
      setLoading(true);
      const res = await workItemApi.getById(idToFetch);
      if (res && res.data) {
        setItem(res.data);
        setSummaryDraft(res.data.summary || '');
        setDescriptionDraft(res.data.description || '');
      }
    } catch (err) {
      console.error('Failed to load item detail:', err);
      toast.error('Không thể tải chi tiết công việc');
    } finally {
      setLoading(false);
    }
  };

  /** Tải lại không bật loading (tránh nháy modal); giữ nguyên bản nháp đang sửa. */
  const refreshDetailSilently = async (idToFetch = currentId) => {
    if (!idToFetch) return;
    try {
      const res = await workItemApi.getById(idToFetch);
      if (res && res.data) {
        setItem(res.data);
        if (!isEditingSummary) setSummaryDraft(res.data.summary || '');
        if (!isEditingDescription) setDescriptionDraft(res.data.description || '');
      }
    } catch (err) {
      console.debug('Silent detail refresh error:', err);
    }
  };

  // Công việc con: tải công việc cha để biết ngân sách điểm (điểm của cha trừ điểm các công việc con khác)
  const [parentForPoints, setParentForPoints] = useState(null);
  const isSubtaskItem = item?.hierarchyLevel === -1 || Boolean(item?.isSubtask) || item?.typeCode === 'SUBTASK';
  useEffect(() => {
    if (!isOpen || !isSubtaskItem || !item?.parentId) return undefined;
    let cancelled = false;
    workItemApi.getById(item.parentId, { skipErrorToast: true })
      .then((res) => { if (!cancelled) setParentForPoints(res?.data || null); })
      .catch(() => { /* không tải được thì để BE chặn khi lưu */ });
    return () => { cancelled = true; };
  }, [isOpen, isSubtaskItem, item?.parentId, item?.storyPoints]);
  const parentBudget = isSubtaskItem && parentForPoints?.id === item?.parentId
    ? childBudget(parentForPoints, item?.id)
    : null;
  // Công việc cha: không được hạ điểm xuống thấp hơn tổng điểm các công việc con
  const minPointsFromChildren = isSubtaskItem ? 0 : sumSubtaskPoints(item);

  const fetchComments = async (idToFetch = currentId) => {
    if (!idToFetch) return;
    try {
      const res = await workItemApi.getComments(idToFetch);
      if (res && res.data) {
        setComments(res.data);
      }
    } catch (err) {
      console.debug('Comments fetch error:', err);
    }
  };

  const fetchAttachments = async (idToFetch = currentId) => {
    if (!idToFetch) return;
    try {
      const res = await workItemApi.getAttachments(idToFetch);
      if (res && res.data) {
        setAttachments(res.data);
      }
    } catch (err) {
      console.debug('Attachments fetch error:', err);
    }
  };

  const fetchLinks = async (idToFetch = currentId) => {
    if (!idToFetch) return;
    try {
      const res = await workItemApi.getLinks(idToFetch);
      if (res && res.data) {
        setLinks(res.data);
      }
    } catch (err) {
      console.debug('Links fetch error:', err);
    }
  };

  const fetchChangelogs = async (idToFetch = currentId) => {
    if (!idToFetch) return;
    try {
      const res = await workItemApi.getChangelogs(idToFetch);
      if (res && res.data) {
        setChangelogs(res.data);
      }
    } catch (err) {
      console.debug('Changelogs fetch error:', err);
    }
  };

  useEffect(() => {
    if (isOpen && currentId) {
      fetchDetail(currentId);
      fetchComments(currentId);
      fetchAttachments(currentId);
      fetchLinks(currentId);
      fetchChangelogs(currentId);
    }
  }, [isOpen, currentId]);

  // Đồng bộ realtime khi modal đang mở: kênh /topic/work-items/{id} của work-service.
  // COMMENT -> tải lại bình luận; TASK (người khác đổi trạng thái, người thực hiện, tiêu đề...) -> tải lại im lặng.
  useEffect(() => {
    if (!isOpen || !currentId) return undefined;
    return subscribeWorkItem(currentId, {
      onStatus: setLiveConnected,
      onSignal: (signal) => {
        if (!signal || signal.actorId === myId) return; // thao tác của mình đã tự tải lại
        if (signal.kind === 'COMMENT') {
          fetchComments(currentId);
          if (signal.type === 'CREATED' && signal.rootCommentId && signal.rootCommentId !== signal.commentId) {
            setExpandedThreads((e) => ({ ...e, [signal.rootCommentId]: true }));
          }
        } else if (signal.kind === 'TASK') {
          refreshDetailSilently(currentId);
          fetchChangelogs(currentId);
        }
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentId, myId]);

  // Dự phòng khi chưa / không kết nối được WebSocket: polling 15 giây, dừng khi tab ẩn
  useEffect(() => {
    if (!isOpen || !currentId || liveConnected) return undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      fetchComments(currentId);
      fetchAttachments(currentId);
      fetchChangelogs(currentId);
    };
    const timer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentId, liveConnected]);

  if (!isOpen) return null;

  // ─── WorkItem Basic Mutators ──────────────────────────────────────────────

  const handleSaveSummary = async () => {
    if (!summaryDraft.trim() || summaryDraft === item?.summary) {
      setIsEditingSummary(false);
      return;
    }
    try {
      const res = await workItemApi.update(currentId, { summary: summaryDraft.trim() });
      if (res && res.data) {
        setItem(res.data);
        toast.success('Đã cập nhật tiêu đề');
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      toast.error('Lỗi khi cập nhật tiêu đề');
    } finally {
      setIsEditingSummary(false);
    }
  };

  const handleSaveDescription = async () => {
    try {
      const res = await workItemApi.update(currentId, { description: descriptionDraft });
      if (res && res.data) {
        setItem(res.data);
        toast.success('Đã cập nhật mô tả');
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      toast.error('Lỗi khi cập nhật mô tả');
    } finally {
      setIsEditingDescription(false);
    }
  };

  const handleExecuteTransition = async (transitionId, resolveAllSubtasks = false) => {
    if (!transitionId) return;
    try {
      if (resolveAllSubtasks) {
        setIsResolvingSubtasks(true);
      }
      setShowStatusDropdown(false);
      const res = await workItemApi.executeTransition(currentId, transitionId, { comment: '', resolveAllSubtasks });
      if (res && res.data) {
        if (res.data.completionApprovalRequested) {
          // Không phải Admin dự án: trạng thái chưa đổi, chỉ tạo yêu cầu "Tạm hoàn thành"
          toast.success('Đã gửi yêu cầu xác nhận hoàn thành. Công việc ở trạng thái Tạm hoàn thành cho tới khi Admin dự án duyệt.', { duration: 5000 });
        } else {
          toast.success(resolveAllSubtasks ? 'Đã hoàn thành tất cả công việc con và công việc cha!' : 'Đã chuyển trạng thái thành công');
        }
        setShowResolveSubtasksModal(false);
        setPendingTransitionId(null);
        fetchDetail(currentId);
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      console.error('Failed to transition item:', err);
      toast.error(err.response?.data?.message || err.message || 'Không thể chuyển trạng thái');
    } finally {
      setIsResolvingSubtasks(false);
    }
  };

  const handleUpdatePriority = async (newPriority) => {
    try {
      setShowPriorityDropdown(false);
      const res = await workItemApi.update(currentId, { priority: newPriority });
      if (res && res.data) {
        setItem(res.data);
        toast.success('Đã cập nhật độ ưu tiên');
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      toast.error('Lỗi cập nhật độ ưu tiên');
    }
  };

  const handleUpdateAssignee = async (newAssigneeId) => {
    if ((newAssigneeId || null) === (item?.assigneeId || null)) return;
    try {
      // Endpoint riêng: hỗ trợ cả HỦY giao (null) và luôn ghi vào Lịch sử
      const res = await workItemApi.changeAssignee(currentId, newAssigneeId || null);
      if (res && res.data) {
        setItem(res.data);
        toast.success(newAssigneeId ? 'Đã giao việc' : 'Đã hủy giao việc');
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      console.error('Failed to update assignee:', err);
      toast.error(err.response?.data?.message || err.message || 'Lỗi khi cập nhật người thực hiện');
    }
  };

  // ─── "Tạm hoàn thành" → Admin dự án xác nhận / từ chối ───────────────────
  const refreshAfterCompletionAction = (updated) => {
    fetchDetail(currentId);
    fetchChangelogs(currentId);
    fetchComments(currentId);
    if (onItemUpdated) onItemUpdated(updated || item);
  };

  const handleApproveCompletion = async () => {
    setCompletionBusy(true);
    try {
      const res = await workItemApi.approveCompletion(currentId);
      toast.success('Đã xác nhận hoàn thành công việc');
      refreshAfterCompletionAction(res?.data);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Không thể xác nhận hoàn thành');
    } finally {
      setCompletionBusy(false);
    }
  };

  const handleRejectCompletion = async () => {
    setCompletionBusy(true);
    try {
      await workItemApi.rejectCompletion(currentId, rejectReason.trim());
      toast.success('Đã từ chối yêu cầu xác nhận hoàn thành');
      setShowRejectForm(false);
      setRejectReason('');
      refreshAfterCompletionAction();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Không thể từ chối yêu cầu');
    } finally {
      setCompletionBusy(false);
    }
  };

  const handleCancelCompletion = async () => {
    setCompletionBusy(true);
    try {
      await workItemApi.cancelCompletion(currentId);
      toast.success('Đã rút lại yêu cầu xác nhận hoàn thành');
      refreshAfterCompletionAction();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Không thể hủy yêu cầu');
    } finally {
      setCompletionBusy(false);
    }
  };

  const handleDeleteItem = async () => {
    const ok = await askConfirm({
      title: 'Xóa công việc',
      message: `Xóa ${item.code} "${item.summary}"? Công việc còn việc con sẽ không xóa được.`,
      confirmText: 'Xóa',
    });
    if (!ok) return;
    try {
      await workItemApi.delete(currentId);
      toast.success('Đã xóa công việc');
      onItemUpdated?.();
      onClose?.();
    } catch (err) {
      console.warn('Không xóa được công việc:', err); // interceptor đã báo lỗi
    }
  };

  const handleUpdateSprint = async (value) => {
    const toBacklog = value === 'BACKLOG';
    const targetSprint = toBacklog ? null : (value || null);
    const currentSprint = item?.sprintId || null;
    if (targetSprint === currentSprint && (targetSprint || toBacklog === Boolean(item?.inBacklog))) return;
    const doneMessage = targetSprint ? 'Đã chuyển giai đoạn' : toBacklog ? 'Đã đưa về kho việc' : 'Đã đưa lên bảng';

    try {
      if (targetSprint) {
        await sprintApi.addItems(targetSprint, [currentId]);
      } else if (currentSprint) {
        await sprintApi.removeItems(currentSprint, [currentId]);
      }
      // Rời giai đoạn thì server mặc định trả về Kho việc, nên phải ghi rõ lựa chọn
      if (!targetSprint) await workItemApi.update(currentId, { inBacklog: toBacklog });
      const res = await workItemApi.getById(currentId);
      if (res && res.data) {
        setItem(res.data);
        toast.success(doneMessage);
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      console.warn('Không đổi được giai đoạn qua sprintApi, thử fallback workItemApi:', err);
      try {
        const res = await workItemApi.update(currentId, { sprintId: targetSprint, inBacklog: toBacklog });
        if (res && res.data) {
          setItem(res.data);
          toast.success(doneMessage);
          fetchChangelogs(currentId);
          if (onItemUpdated) onItemUpdated(res.data);
        }
      } catch (fallbackErr) {
        console.error('Lỗi khi đổi giai đoạn:', fallbackErr);
        toast.error('Lỗi khi chuyển giai đoạn');
      }
    }
  };

  const handleUpdateStoryPoints = async (val) => {
    const num = parseFloat(val);
    if (isNaN(num) && val !== '') return;
    if (val !== '') {
      // Chặn sớm ở FE (BE vẫn kiểm tra lại): con <= phần còn lại của cha, cha >= tổng điểm các con
      const rejection = checkChildPoints(parentBudget, num)
        || (num < minPointsFromChildren
          ? `Điểm của công việc cha không thể nhỏ hơn tổng điểm các công việc con (${formatPoints(minPointsFromChildren)} điểm).`
          : '');
      if (rejection) {
        toast.error(rejection, { id: rejection });
        return;
      }
    }
    try {
      const res = await workItemApi.update(currentId, { storyPoints: val === '' ? null : num });
      if (res && res.data) {
        setItem(res.data);
        toast.success('Đã cập nhật điểm ước lượng');
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      // Câu lỗi của máy chủ (vd: vượt điểm của công việc cha) đã được hiện bởi interceptor
      console.error('Failed to update story points:', err);
    }
  };

  const handleUpdateDueDate = async (newDate) => {
    try {
      const res = await workItemApi.update(currentId, { dueDate: newDate || null });
      if (res && res.data) {
        setItem(res.data);
        toast.success('Đã cập nhật hạn chót');
        fetchChangelogs(currentId);
        if (onItemUpdated) onItemUpdated(res.data);
      }
    } catch (err) {
      console.error('Failed to update due date:', err);
      toast.error('Lỗi khi cập nhật hạn chót');
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    try {
      await workItemApi.createSubtask(currentId, { summary: newSubtaskTitle.trim() });
      toast.success('Đã thêm công việc con mới');
      setNewSubtaskTitle('');
      setIsAddingSubtask(false);
      fetchDetail(currentId);
      if (onItemUpdated) onItemUpdated();
    } catch (err) {
      toast.error('Lỗi khi tạo công việc con');
    }
  };

  // ─── Step 5.4: Comments Logic ──────────────────────────────────────────────

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    try {
      await workItemApi.addComment(currentId, { body: commentDraft.trim() });
      toast.success('Đã gửi bình luận');
      setCommentDraft('');
      fetchComments(currentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi khi gửi bình luận');
    }
  };

  /** Mở / đóng ô trả lời trong luồng của `root`, nhắm tới `target` (gốc hoặc một phản hồi); tự điền @tác-giả. */
  const toggleReply = (root, target) => {
    if (replyParentId === root.id && replyTarget?.id === target.id) {
      setReplyParentId(null);
      setReplyTarget(null);
      return;
    }
    setReplyParentId(root.id);
    setReplyTarget({ id: target.id, authorId: target.authorId, authorName: target.authorName });
    setExpandedThreads((e) => ({ ...e, [root.id]: true }));
    setReplyDraft(target.authorId && target.authorId !== myId && target.authorName
      ? `@[${target.authorName}](${target.authorId}) `
      : '');
  };

  const handleAddReply = async (parentCommentId) => {
    if (!replyDraft.trim()) return;
    try {
      await workItemApi.addComment(currentId, { body: replyDraft.trim(), parentCommentId: replyTarget?.id || parentCommentId });
      toast.success('Đã trả lời bình luận');
      setReplyDraft('');
      setReplyParentId(null);
      setReplyTarget(null);
      fetchComments(currentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi khi gửi phản hồi');
    }
  };

  const handleSaveEditComment = async (commentId) => {
    if (!editingCommentDraft.trim()) return;
    try {
      await workItemApi.updateComment(currentId, commentId, { body: editingCommentDraft.trim() });
      toast.success('Đã cập nhật bình luận');
      setEditingCommentId(null);
      setEditingCommentDraft('');
      fetchComments(currentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể cập nhật bình luận');
    }
  };

  const handleDeleteComment = async (commentId, hasReplies = false) => {
    const message = hasReplies
      ? 'Xóa bình luận này? Các phản hồi trong luồng vẫn được giữ lại.'
      : 'Bạn có chắc chắn muốn xóa bình luận này?';
    if (!(await askConfirm({ title: 'Xóa bình luận', message, confirmText: 'Xóa' }))) return;
    try {
      await workItemApi.deleteComment(currentId, commentId);
      toast.success('Đã xóa bình luận');
      fetchComments(currentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể xóa bình luận');
    }
  };

  // ─── Step 5.4: Attachments Logic ───────────────────────────────────────────

  const handleFileUpload = async (files) => {
    if (!files || files.length === 0) return;
    setIsUploadingFile(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('file', files[i]);
        await workItemApi.uploadAttachment(currentId, formData);
      }
      toast.success('Đã tải lên tệp đính kèm');
      fetchAttachments(currentId);
      fetchChangelogs(currentId);
    } catch (err) {
      console.error('File upload error:', err);
      toast.error(err.response?.data?.message || 'Không thể tải lên tệp tin');
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!(await askConfirm({ title: 'Xóa tệp đính kèm', message: 'Bạn có chắc chắn muốn xóa tệp đính kèm này?', confirmText: 'Xóa' }))) return;
    try {
      await workItemApi.deleteAttachment(currentId, attachmentId);
      toast.success('Đã xóa tệp đính kèm');
      fetchAttachments(currentId);
      fetchChangelogs(currentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể xóa tệp tin');
    }
  };

  // Tải qua axios (có token). Thẻ <a href> trần không gửi được Authorization và thiếu tiền tố /work.
  const handleDownloadAttachment = async (att) => {
    if (downloadingAttId) return;
    setDownloadingAttId(att.id);
    try {
      const blob = await workItemApi.downloadAttachment(att.id);
      saveBlob(blob, att.fileName);
    } catch (err) {
      const status = err?.status ?? err?.response?.status;
      toast.error(status === 404 ? 'Không tìm thấy tệp (có thể đã bị xóa)' : status === 403 ? 'Bạn không có quyền tải tệp này' : 'Không thể tải tệp về');
    } finally {
      setDownloadingAttId(null);
    }
  };

  const getFileIcon = (contentType = '', fileName = '') => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (contentType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'].includes(ext)) {
      return ImageIcon;
    }
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
      return FileArchive;
    }
    if (['js', 'jsx', 'ts', 'tsx', 'json', 'html', 'css', 'java', 'py', 'sql'].includes(ext)) {
      return CodeIcon;
    }
    return FileText;
  };

  // ─── Step 5.4: Linked Issues Logic ─────────────────────────────────────────

  // Dòng phụ: loại · trạng thái · giai đoạn; kèm dòng cha / hạng mục nếu có
  const describeLinkCandidate = (it) => {
    const meta = [
      getTypeDisplayName(it.typeCode || it.typeName),
      getStatusDisplayName(it.statusName),
      it.sprintName || 'Chưa vào giai đoạn',
    ].join(' · ');
    const ancestors = [
      it.parentCode && { type: it.parentTypeCode, code: it.parentCode, summary: it.parentSummary },
      it.grandParentCode && { type: it.grandParentTypeCode, code: it.grandParentCode, summary: it.grandParentSummary },
    ].filter(Boolean);
    return (
      <>
        <span style={{ display: 'block' }}>{meta}</span>
        {ancestors.map((a) => (
          <span key={a.code} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {getTypeDisplayName(a.type)}: <span style={{ color: '#3C3F45' }}>{a.code}</span>{a.summary ? ` · ${a.summary}` : ''}
          </span>
        ))}
      </>
    );
  };

  const handleSearchLinkCandidates = (query) => {
    setLinkSearchQuery(query);
    setSelectedTargetItem(null);
    const seq = ++linkSearchSeqRef.current;
    clearTimeout(linkSearchTimerRef.current);
    if (!query.trim() || !item?.projectId) {
      setLinkSearchResults([]);
      setIsSearchingLinks(false);
      return;
    }
    setIsSearchingLinks(true);
    linkSearchTimerRef.current = setTimeout(() => runLinkSearch(query, seq), 300);
  };

  const runLinkSearch = async (query, seq) => {
    try {
      const res = await workItemApi.listAll({
        projectId: item.projectId,
        keyword: query.trim(),
        statusCategories: 'TODO,IN_PROGRESS', // chỉ công việc chưa hoàn thành
        size: 20,
      });
      if (seq !== linkSearchSeqRef.current) return;
      const list = res?.data?.content || res?.data || [];
      // Exclude: current item, parent item, and direct subtasks/children (Anti-Self-Parent rule)
      const filtered = list.filter((it) => {
        if (it.id === currentId) return false;
        if (item?.parentId && it.id === item.parentId) return false;
        if (item?.subtasks?.some((st) => st.id === it.id)) return false;
        if (item?.childStories?.some((cs) => cs.id === it.id)) return false;
        return true;
      });
      setLinkSearchResults(filtered);
    } catch (err) {
      console.debug('Failed to search link candidates:', err);
      if (seq === linkSearchSeqRef.current) setLinkSearchResults([]);
    } finally {
      if (seq === linkSearchSeqRef.current) setIsSearchingLinks(false);
    }
  };

  // Loại "chặn": ẩn Hạng mục lớn (không có giai đoạn riêng nên không kiểm tra được chuyện kẹt)
  // và việc ở giai đoạn đến trước giai đoạn của việc đang mở (xem blockerStartsTooLate)
  const isBlocksLink = linkRelationType === 'BLOCKS';
  const hiddenEpicCandidates = isBlocksLink ? linkSearchResults.filter(isEpicItem) : [];
  const hiddenStuckCandidates = isBlocksLink
    ? linkSearchResults.filter((c) => !isEpicItem(c) && blockerStartsTooLate(item, c))
    : [];
  const visibleLinkCandidates = isBlocksLink
    ? linkSearchResults.filter((c) => !hiddenEpicCandidates.includes(c) && !hiddenStuckCandidates.includes(c))
    : linkSearchResults;
  const hiddenLinkNotes = [
    hiddenEpicCandidates.length > 0 && `${hiddenEpicCandidates.length} hạng mục lớn (không dùng để chặn tiến độ)`,
    hiddenStuckCandidates.length > 0
      && `${hiddenStuckCandidates.length} công việc ở giai đoạn bắt đầu trước (${item?.code} thuộc "${item?.sprintName}" chưa bắt đầu nên chưa thể xong trước chúng)`,
  ].filter(Boolean);
  const hasHiddenLinkCandidates = hiddenLinkNotes.length > 0;
  // Việc đã chọn (trước khi đổi sang loại "chặn") mà không còn hợp lệ: báo lỗi và khóa nút
  let selectedTargetProblem = null;
  if (isBlocksLink && selectedTargetItem) {
    if (isEpicItem(selectedTargetItem)) {
      selectedTargetProblem = `${selectedTargetItem.code} là hạng mục lớn nên không dùng để chặn tiến độ. Hãy chọn công việc khác hoặc loại quan hệ khác.`;
    } else if (blockerStartsTooLate(item, selectedTargetItem)) {
      selectedTargetProblem = `Không thể chặn: ${item?.code} thuộc "${item?.sprintName}" chưa bắt đầu nên chưa thể xong trước ${selectedTargetItem.code}. Hãy chọn loại quan hệ khác hoặc đưa ${item?.code} vào giai đoạn trước.`;
    }
  }

  const handleCreateLink = async () => {
    if (!selectedTargetItem) {
      toast.error('Vui lòng chọn một công việc để liên kết');
      return;
    }
    if (selectedTargetProblem) return; // nút đã bị vô hiệu; backend cũng từ chối trường hợp kẹt giai đoạn

    // Scale Mismatch check for BLOCKS between Epic and Subtask
    const isCurrentEpic = item?.hierarchyLevel === 1 || item?.typeCode === 'EPIC';
    const isCurrentSubtask = item?.hierarchyLevel === -1 || item?.isSubtask || item?.typeCode === 'SUBTASK';
    const isTargetEpic = selectedTargetItem?.hierarchyLevel === 1 || selectedTargetItem?.typeCode === 'EPIC';
    const isTargetSubtask = selectedTargetItem?.hierarchyLevel === -1 || selectedTargetItem?.isSubtask || selectedTargetItem?.typeCode === 'SUBTASK';

    if (linkRelationType === 'BLOCKS' && ((isCurrentEpic && isTargetSubtask) || (isCurrentSubtask && isTargetEpic))) {
      toast.error('Không thể tạo liên kết cản trở trực tiếp giữa Hạng mục lớn và Công việc con (chênh lệch cấp bậc). Vui lòng liên kết ở cấp độ công việc tiêu chuẩn.');
      return;
    }

    setIsCreatingLink(true);
    try {
      await workItemApi.createLink(currentId, {
        targetItemId: selectedTargetItem.id,
        linkType: linkRelationType,
      });
      toast.success('Đã liên kết công việc thành công');
      setShowLinkModal(false);
      setSelectedTargetItem(null);
      setLinkSearchQuery('');
      setLinkSearchResults([]);
      fetchLinks(currentId);
      fetchChangelogs(currentId);
    } catch (err) {
      console.error('Link creation error:', err);
      toast.error(err.response?.data?.message || err.message || 'Không thể tạo liên kết công việc');
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleDeleteLink = async (linkId) => {
    if (!(await askConfirm({ title: 'Gỡ liên kết', message: 'Bạn có chắc muốn gỡ bỏ liên kết này?', confirmText: 'Gỡ bỏ' }))) return;
    try {
      await workItemApi.deleteLink(currentId, linkId);
      toast.success('Đã xóa liên kết');
      fetchLinks(currentId);
      fetchChangelogs(currentId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể xóa liên kết');
    }
  };

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const formatRelativeTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffSeconds = Math.floor((now - date) / 1000);

    if (diffSeconds < 60) return 'Vừa xong';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} phút trước`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return date.toLocaleDateString('vi-VN');
  };

  const priorityInfo = getPriorityConfig(item?.priority);
  const todayStr = new Date().toISOString().substring(0, 10);
  const isOverdue = item?.dueDate && item.dueDate < todayStr && item?.statusCategory !== 'DONE';
  const typeCode = item?.typeCode?.toUpperCase() || 'TASK';
  const typeInfo = TYPE_ICONS[typeCode] || TYPE_ICONS.TASK;

  const subtaskTotal = item?.subtasks?.length || 0;
  const subtaskDone = item?.subtasks?.filter((s) => s.statusCategory === 'DONE').length || 0;
  const progressPercent = subtaskTotal > 0 ? (subtaskDone / subtaskTotal) * 100 : 0;

  // Group links by relationship description
  const groupedLinks = links.reduce((acc, link) => {
    const groupKey = link.relationshipDescription || 'Liên kết';
    if (!acc[groupKey]) acc[groupKey] = [];
    acc[groupKey].push(link);
    return acc;
  }, {});

  return (
    <ModalShell
      labelledBy="wid-title"
      size="xxl"
      top="4vh"
      fill
      padded={false}
      onClose={onClose}
      zIndex={50}
      bodyStyle={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, position: 'relative' }}>
        {/* ─── Top Header Bar ─── */}
        <div
          style={{
            height: 48,
            minHeight: 48,
            padding: '0 16px',
            borderBottom: '1px solid #ECECEF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#FFFFFF',
          }}
        >
          {/* Breadcrumbs & Issue Type Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#6B6F76', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, color: '#1B1B1F' }}>{item?.projectKey || 'PROJECT'}</span>
            <span>/</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span id="wid-title" style={{ fontWeight: 600, color: '#2563EB', fontSize: 14 }}>{item?.code || '...'}</span>
            </div>

            {item?.githubLinks && item.githubLinks.filter(l => l.linkType === 'ISSUE' || l.linkType === 'PULL_REQUEST').map(gh => {
              const isPr = gh.linkType === 'PULL_REQUEST';
              // OPEN: xanh lá · MERGED: tím · CLOSED: xám
              const tone = gh.status === 'MERGED'
                ? { bg: '#F4F4F7', border: '#DCDCE1', fg: '#7C3AED', chip: '#F4F4F7' }
                : gh.status === 'CLOSED'
                  ? { bg: '#F0F0F3', border: '#DCDCE1', fg: '#6B6F76', chip: '#E6E6EA' }
                  : { bg: '#F4F4F7', border: '#DCDCE1', fg: '#059669', chip: '#F4F4F7' };
              return (
              <a
                key={gh.id || `${gh.linkType}-${gh.githubNumber}`}
                href={gh.url}
                target="_blank"
                rel="noreferrer"
                title={`GitHub ${isPr ? 'Pull Request' : 'Issue'} #${gh.githubNumber}: ${gh.title || ''} (${gh.status})`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '2px 8px',
                  borderRadius: 6,
                  backgroundColor: tone.bg,
                  border: `1px solid ${tone.border}`,
                  color: tone.fg,
                  fontSize: 11,
                  fontWeight: 600,
                  textDecoration: 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>{isPr ? 'PR' : 'GitHub'} #{gh.githubNumber}</span>
                <span style={{ fontSize: 10, padding: '1px 4px', borderRadius: 4, backgroundColor: tone.chip }}>
                  {gh.status}
                </span>
                <ExternalLink size={11} />
              </a>
              );
            })}

            {(() => {
              const displayColor = item?.typeColor || typeInfo.color || '#2563EB';
              const lvl = item?.hierarchyLevel;
              const lvlLabel = lvl === 1 ? 'Cấp 3' : lvl === 0 ? 'Cấp 2' : lvl === -1 ? 'Cấp 1' : null;
              return (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#6B6F76' }}>
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: displayColor, flexShrink: 0 }} />
                  <span>{getTypeDisplayName(item?.typeName || typeInfo.label)}{lvlLabel ? ` · ${lvlLabel}` : ''}</span>
                </span>
              );
            })()}

            {item?.parentCode && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  color: '#6554C0',
                  backgroundColor: '#F4F4F7',
                  border: '1px solid #DCDCE1',
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
                onClick={() => {
                  if (item.parentId) setCurrentId(item.parentId);
                }}
                title={`Mở công việc cha: ${item.parentSummary || item.parentCode}`}
              >
                <span>Cha:</span>
                <span style={{ fontWeight: 600 }}>{item.parentCode}</span>
                {item.parentSummary && (
                  <span style={{ color: '#6B6F76', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    - {item.parentSummary}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {canEdit && (
            <button
              onClick={() => setShowLinkModal(true)}
              style={{
                border: '1px solid #DCDCE1',
                backgroundColor: '#FFFFFF',
                padding: '5px 10px',
                borderRadius: 6,
                cursor: 'pointer',
                color: '#3C3F45',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                fontWeight: 600,
              }}
              title="Thêm liên kết công việc"
            >
              <Link2 size={14} color="#2563EB" />
              <span>Liên kết công việc</span>
            </button>
            )}
            {canDeleteItem && item && (
              <button
                type="button"
                aria-label="Xóa công việc"
                title="Xóa công việc"
                onClick={handleDeleteItem}
                style={{ border: 'none', background: 'transparent', padding: 6, borderRadius: 6, cursor: 'pointer', color: '#B42318' }}
              >
                <Trash2 size={15} />
              </button>
            )}
            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                toast.success('Đã sao chép liên kết');
              }}
              style={{
                border: 'none',
                background: 'transparent',
                padding: '6px 10px',
                borderRadius: 6,
                cursor: 'pointer',
                color: '#6B6F76',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
              }}
              title="Chia sẻ liên kết"
            >
              <Share2 size={14} />
            </button>
            <button
              onClick={onClose}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 6,
                borderRadius: 6,
                cursor: 'pointer',
                color: '#6B6F76',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ─── Modal Body (2 Columns Layout) ─── */}
        {loading ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6B6F76' }}>
            Đang tải dữ liệu chi tiết công việc...
          </div>
        ) : (
          <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
            {/* ─── Left Column: Main Content (64% Width) ─── */}
            <div
              style={{
                flex: '0 0 64%',
                padding: '24px 28px',
                overflowY: 'auto',
                borderRight: '1px solid #E6E6EA',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
              }}
            >
              {/* ─── Warning Banners ─── */}
              {item?.isBlocked && (
                <div
                  style={{
                    padding: '12px 16px',
                    backgroundColor: '#FDF6F5',
                    border: '1px solid #DCDCE1',
                    borderRadius: 8,
                    color: '#B42318',
                    fontSize: 13,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <Lock size={16} color="#B42318" />
                    <span>CÔNG VIỆC ĐANG BỊ CẢN TRỞ</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#B42318', lineHeight: 1.5 }}>
                    Công việc này không thể chuyển sang <strong>Đang thực hiện</strong> hoặc <strong>Hoàn thành</strong> vì đang bị cản trở bởi các công việc chưa xong:
                  </div>
                  {item?.blockingWorkItems && item.blockingWorkItems.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                      {item.blockingWorkItems.map((b) => (
                        <span
                          key={b.id}
                          onClick={() => setCurrentId(b.id)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: 6,
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #DCDCE1',
                            color: '#B42318',
                            fontWeight: 600,
                            fontSize: 12,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                          title={`Mở công việc cản trở: ${b.summary}`}
                        >
                          <Lock size={11} />
                          <span>[{b.code}] {b.summary}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {item?.hasTimelineConflict && (
                <div
                  style={{
                    padding: '12px 16px',
                    backgroundColor: '#F4F4F7',
                    border: '1px solid #DCDCE1',
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    color: '#B45309',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertTriangle size={18} color="#B45309" style={{ flexShrink: 0 }} />
                    <div>
                      <strong>Cảnh báo lệch hạn: </strong>
                      <span>{item.timelineConflictMessage || 'Hạn chót của công việc con vượt quá hạn chót của công việc cha'}</span>
                    </div>
                  </div>
                  {item?.parentId && item?.parent?.dueDate && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await workItemApi.update(currentId, { dueDate: item.parent.dueDate });
                          toast.success(`Đã đồng bộ hạn chót theo công việc cha (${item.parent.dueDate})`);
                          fetchDetail(currentId);
                          fetchChangelogs(currentId);
                        } catch (err) {
                          toast.error('Lỗi khi đồng bộ hạn chót');
                        }
                      }}
                      style={{
                        padding: '5px 12px',
                        borderRadius: 6,
                        border: '1px solid #B45309',
                        backgroundColor: '#FFFFFF',
                        color: '#B45309',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: 'none',
                      }}
                    >
                      Đồng bộ hạn theo công việc cha ({item.parent.dueDate})
                    </button>
                  )}
                </div>
              )}

              {item?.hasDependencyConflict && (
                <div
                  style={{
                    padding: '10px 16px',
                    backgroundColor: '#F4F4F7',
                    border: '1px solid #DCDCE1',
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    color: '#2563EB',
                    fontSize: 13,
                  }}
                >
                  <AlertCircle size={17} color="#2563EB" style={{ flexShrink: 0 }} />
                  <span>{item.dependencyConflictMessage || 'Xung đột thời gian: Công việc cản trở kết thúc sau ngày bắt đầu dự kiến của công việc này'}</span>
                </div>
              )}

              {/* Summary */}
              <div>
                {isEditingSummary ? (
                  <input
                    type="text"
                    value={summaryDraft}
                    onChange={(e) => setSummaryDraft(e.target.value)}
                    onBlur={handleSaveSummary}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveSummary()}
                    autoFocus
                    style={{
                      width: '100%',
                      fontSize: 20,
                      fontWeight: 600,
                      color: '#1B1B1F',
                      padding: '4px 8px',
                      borderRadius: 6,
                      border: '2px solid #2563EB',
                      outline: 'none',
                    }}
                  />
                ) : (
                  <h2
                    onClick={() => canEdit && setIsEditingSummary(true)}
                    title={canEdit ? 'Nhấn để sửa tiêu đề' : undefined}
                    style={{
                      fontSize: 20,
                      fontWeight: 600,
                      color: '#1B1B1F',
                      cursor: 'pointer',
                      padding: '4px 0',
                      lineHeight: 1.3,
                    }}
                    title="Nhấn để chỉnh sửa tiêu đề"
                  >
                    {item?.summary || 'Chưa có tiêu đề'}
                  </h2>
                )}
              </div>

              {/* Description */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#3C3F45' }}>Mô tả chi tiết</span>
                  {!isEditingDescription && canEdit && (
                    <button
                      onClick={() => canEdit && setIsEditingDescription(true)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#2563EB',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Chỉnh sửa
                    </button>
                  )}
                </div>

                {isEditingDescription ? (
                  <div>
                    <textarea
                      rows={5}
                      value={descriptionDraft}
                      onChange={(e) => setDescriptionDraft(e.target.value)}
                      placeholder="Thêm mô tả, tiêu chí nghiệm thu, link tài liệu (Hỗ trợ Markdown)..."
                      style={{
                        width: '100%',
                        fontSize: 13,
                        padding: 12,
                        borderRadius: 6,
                        border: '1px solid #DCDCE1',
                        outline: 'none',
                        fontFamily: 'inherit',
                        resize: 'vertical',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button
                        onClick={handleSaveDescription}
                        style={{
                          backgroundColor: '#2563EB',
                          color: '#FFFFFF',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: 6,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Lưu
                      </button>
                      <button
                        onClick={() => {
                          setDescriptionDraft(item?.description || '');
                          setIsEditingDescription(false);
                        }}
                        style={{
                          backgroundColor: '#F0F0F3',
                          color: '#3C3F45',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: 6,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => canEdit && setIsEditingDescription(true)}
                    style={{
                      padding: 12,
                      backgroundColor: '#FAFAFB',
                      borderRadius: 6,
                      fontSize: 13,
                      color: item?.description ? '#3C3F45' : '#6B6F76',
                      cursor: 'pointer',
                      minHeight: 56,
                      lineHeight: 1.6,
                      whiteSpace: 'pre-wrap',
                      border: '1px solid #E6E6EA',
                    }}
                  >
                    {item?.description || 'Chưa có mô tả chi tiết. Bấm vào đây để thêm...'}
                  </div>
                )}
              </div>

              {/* ─── Linked Issues Section (Step 5.4) ─── */}
              {links.length > 0 && (
                <div style={{ borderTop: '1px solid #F0F0F3', paddingTop: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Link2 size={16} color="#2563EB" />
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#3C3F45' }}>Công việc liên kết</span>
                      <span style={{ fontSize: 11, backgroundColor: '#F4F4F7', color: '#2563EB', padding: '1px 6px', borderRadius: 10, fontWeight: 600 }}>
                        {links.length}
                      </span>
                    </div>
                    {canEdit && (
                    <button
                      onClick={() => setShowLinkModal(true)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#2563EB',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      <Plus size={13} /> Thêm liên kết
                    </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {Object.entries(groupedLinks).map(([groupTitle, groupItems]) => (
                      <div key={groupTitle} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span style={{ fontSize: 12, color: '#6B6F76' }}>
                          {groupTitle} ({groupItems.length})
                        </span>
                        {groupItems.map((lnk) => {
                          const linkedTypeCode = lnk.linkedItemTypeCode?.toUpperCase() || 'TASK';
                          const LIcon = (TYPE_ICONS[linkedTypeCode] || TYPE_ICONS.TASK).icon;
                          const isDone = lnk.linkedItemStatusCategory === 'DONE';

                          return (
                            <div
                              key={lnk.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 12px',
                                backgroundColor: '#FAFAFB',
                                borderRadius: 6,
                                border: '1px solid #E6E6EA',
                                fontSize: 13,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                                <LIcon size={15} color={lnk.linkedItemTypeColor || '#2563EB'} />
                                <span
                                  onClick={() => setCurrentId(lnk.linkedItemId)}
                                  style={{
                                    fontWeight: 600,
                                    color: '#2563EB',
                                    cursor: 'pointer',
                                    fontSize: 12,
                                  }}
                                  title="Xem công việc này"
                                >
                                  {lnk.linkedItemCode}
                                </span>
                                <span
                                  style={{
                                    color: isDone ? '#6B6F76' : '#1B1B1F',
                                    textDecoration: isDone ? 'line-through' : 'none',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {lnk.linkedItemSummary}
                                </span>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 600,
                                    padding: '2px 8px',
                                    borderRadius: 4,
                                    backgroundColor: lnk.linkedItemStatusColorHex ? `${lnk.linkedItemStatusColorHex}15` : '#F4F4F7',
                                    color: lnk.linkedItemStatusColorHex || '#2563EB',
                                  }}
                                >
                                  {getStatusDisplayName(lnk.linkedItemStatusName || 'Cần làm')}
                                </span>
                                {canEdit && (
                                <button
                                  onClick={() => handleDeleteLink(lnk.id)}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    color: '#6B6F76',
                                    padding: 2,
                                  }}
                                  title="Gỡ bỏ liên kết"
                                >
                                  <Trash2 size={14} />
                                </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sub-tasks Section (Only for Level 0 Standard items, not Epics) */}
              {(item?.hierarchyLevel !== 1 && item?.typeCode !== 'EPIC') && (
                <div style={{ borderTop: '1px solid #F0F0F3', paddingTop: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#3C3F45' }}>Công việc con</span>
                      {subtaskTotal > 0 && (
                        <span style={{ fontSize: 12, color: '#6B6F76' }}>
                          {subtaskDone}/{subtaskTotal} hoàn thành ({Math.round(progressPercent)}%)
                        </span>
                      )}
                    </div>
                    {!isAddingSubtask && canCreateSubtask && (
                      <button
                        onClick={() => setIsAddingSubtask(true)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#2563EB',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Plus size={14} />
                        <span>Thêm công việc con</span>
                      </button>
                    )}
                  </div>

                  {subtaskTotal > 0 && (
                    <div
                      style={{
                        height: 6,
                        backgroundColor: '#E6E6EA',
                        borderRadius: 3,
                        overflow: 'hidden',
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{
                          width: `${progressPercent}%`,
                          height: '100%',
                          backgroundColor: '#2E9E5B',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {item?.subtasks?.map((sub) => {
                      const isDone = sub.statusCategory === 'DONE';
                      return (
                        <div
                          key={sub.id}
                          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', backgroundColor: '#FFFFFF', borderRadius: 6, border: '1px solid #E6E6EA', fontSize: 13 }}
                        >
                          <CheckCircle2 size={16} color={isDone ? '#2E9E5B' : '#A0A3AA'} style={{ flexShrink: 0 }} aria-hidden="true" />
                          <button
                            type="button"
                            onClick={() => setCurrentId(sub.id)}
                            title="Bấm để xem chi tiết công việc này"
                            style={{ border: 0, background: 'none', padding: 0, fontSize: 12, fontWeight: 600, color: '#2563EB', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit' }}
                          >
                            {sub.code}
                          </button>
                          <span
                            title={sub.summary}
                            style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: isDone ? '#6B6F76' : '#1B1B1F', textDecoration: isDone ? 'line-through' : 'none' }}
                          >
                            {sub.summary}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 92, flexShrink: 0, fontSize: 12, color: '#3C3F45', whiteSpace: 'nowrap' }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: sub.statusColorHex || '#A0A3AA', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{getStatusDisplayName(sub.statusName)}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {isAddingSubtask && (
                    <form onSubmit={handleAddSubtask} style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        placeholder="Nhập tiêu đề công việc con..."
                        autoFocus
                        style={{
                          flex: 1,
                          fontSize: 13,
                          padding: '6px 10px',
                          borderRadius: 6,
                          border: '1px solid #2563EB',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="submit"
                        style={{
                          backgroundColor: '#2563EB',
                          color: '#FFFFFF',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Tạo
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingSubtask(false)}
                        style={{
                          backgroundColor: '#F0F0F3',
                          color: '#3C3F45',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Hủy
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* ─── Epic Child Stories & Progress (Step 5.5) ─── */}
              {(item?.hierarchyLevel === 1 || item?.typeCode === 'EPIC') && (
                <div style={{ border: '1px solid #E6E6EA', backgroundColor: '#FAFAFB', borderRadius: 8, padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Bookmark size={15} color="#6B6F76" aria-hidden="true" />
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#1B1B1F' }}>
                        Công việc trực thuộc Hạng mục lớn ({item?.childStories?.length || 0})
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#6B6F76', whiteSpace: 'nowrap' }}>
                      {item?.doneStoryPoints || 0} / {item?.totalStoryPoints || 0} điểm ước lượng hoàn thành
                    </div>
                  </div>

                  {/* Epic Progress Bar */}
                  {item?.totalStoryPoints > 0 && (
                    <div style={{ width: '100%', height: 6, backgroundColor: '#E6E6EA', borderRadius: 3, overflow: 'hidden', marginBottom: 12 }}>
                      <div
                        style={{
                          width: `${Math.min(100, Math.round(((item.doneStoryPoints || 0) / item.totalStoryPoints) * 100))}%`,
                          height: '100%',
                          backgroundColor: '#2E9E5B',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  )}

                  {/* Child Stories List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {item?.childStories && item.childStories.length > 0 ? (
                      item.childStories.map((cs) => {
                        const isDone = cs.statusCategory === 'DONE';
                        return (
                          <div
                            key={cs.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 12,
                              padding: '8px 12px',
                              backgroundColor: '#FFFFFF',
                              borderRadius: 6,
                              border: '1px solid #E6E6EA',
                              fontSize: 13,
                            }}
                          >
                            <span
                              style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: cs.typeColor || '#2563EB', flexShrink: 0 }}
                              title={getTypeDisplayName(cs.typeName || cs.typeCode)}
                            />
                            <button
                              type="button"
                              onClick={() => setCurrentId(cs.id)}
                              title="Bấm để xem chi tiết công việc này"
                              style={{ border: 0, background: 'none', padding: 0, fontSize: 12, fontWeight: 600, color: '#2563EB', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit' }}
                            >
                              {cs.code}
                            </button>
                            <span
                              title={cs.summary}
                              style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: isDone ? '#6B6F76' : '#1B1B1F', textDecoration: isDone ? 'line-through' : 'none' }}
                            >
                              {cs.summary}
                            </span>
                            {cs.storyPoints != null && (
                              <span style={{ fontSize: 12, color: '#6B6F76', whiteSpace: 'nowrap', flexShrink: 0 }} title={`${cs.storyPoints} điểm ước lượng`}>
                                {cs.storyPoints} đ
                              </span>
                            )}
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 92, flexShrink: 0, fontSize: 12, color: '#3C3F45', whiteSpace: 'nowrap' }}>
                              <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: cs.statusColorHex || '#A0A3AA', flexShrink: 0 }} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{getStatusDisplayName(cs.statusName || 'Cần làm')}</span>
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ fontSize: 12, color: '#6B6F76', fontStyle: 'italic' }}>
                        Chưa có công việc con nào được gắn vào Hạng mục lớn này.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ─── Activity Tabs (Comments, Attachments, History) ─── */}
              <div style={{ marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid #ECECEF', paddingBottom: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: '#6B6F76' }}>Hoạt động</span>
                  <SegmentedTabs
                    items={[
                      { id: 'comments', label: `Bình luận (${comments.length})` },
                      { id: 'attachments', label: `Tệp đính kèm (${attachments.length})` },
                      { id: 'history', label: `Lịch sử (${changelogs.length})` },
                    ]}
                    value={activeTab}
                    onChange={setActiveTab}
                  />
                </div>

                {/* Bình luận */}
                {activeTab === 'comments' && (
                  <div>
                    <style>{`
                      .cm-box{border:1px solid #DCDCE1;border-radius:8px;background:#FFFFFF}
                      .cm-box:focus-within{border-color:#2563EB}
                      .cm-act{border:0;background:none;padding:0;font:12px Inter,system-ui,sans-serif;color:#6B6F76;cursor:pointer}
                      .cm-act:hover{color:#1B1B1F;text-decoration:underline}
                      .cm-act.danger:hover{color:#B42318}
                      .cm-act:focus-visible,.cm-btn:focus-visible{outline:2px solid #2563EB;outline-offset:2px;border-radius:4px}
                      .cm-btn{height:28px;padding:0 12px;border-radius:6px;font:500 13px Inter,system-ui,sans-serif;cursor:pointer;border:1px solid #DCDCE1;background:#FFFFFF;color:#1B1B1F}
                      .cm-btn:hover:not(:disabled){background:#F4F4F7}
                      .cm-btn.primary{background:#2563EB;border-color:#2563EB;color:#FFFFFF}
                      .cm-btn.primary:hover:not(:disabled){background:#1D4ED8}
                      .cm-btn:disabled{opacity:.55;cursor:not-allowed}
                    `}</style>

                    {!canComment && (
                      <div style={{ fontSize: 12, color: '#6B6F76', marginBottom: 16 }}>Bạn không có quyền bình luận trong dự án này.</div>
                    )}

                    {canComment && (
                      <form onSubmit={handleAddComment} className="cm-box" style={{ marginBottom: 20 }}>
                        <MentionTextarea
                          rows={3}
                          value={commentDraft}
                          onChange={setCommentDraft}
                          members={members}
                          excludeUserId={myId}
                          placeholder="Viết bình luận… Gõ @ để nhắc tên"
                          style={{ width: '100%', boxSizing: 'border-box', fontSize: 13, padding: '10px 12px', border: 0, outline: 'none', background: 'transparent', fontFamily: 'inherit', resize: 'vertical', display: 'block' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 12px', borderTop: '1px solid #ECECEF' }}>
                          <span
                            style={{ flex: 1, fontSize: 12, color: '#6B6F76' }}
                            title={liveConnected ? 'Bình luận mới hiện ngay, không cần tải lại' : 'Đang đồng bộ định kỳ 15 giây'}
                          >
                            <span aria-hidden="true" style={{ color: liveConnected ? '#16A34A' : '#A1A1AA' }}>●</span>{' '}
                            {liveConnected ? 'Đang cập nhật trực tiếp' : 'Đồng bộ định kỳ'} · Gõ @ để nhắc tên
                          </span>
                          <button type="submit" className="cm-btn primary" disabled={!commentDraft.trim()}>Gửi</button>
                        </div>
                      </form>
                    )}

                    {comments.length === 0 ? (
                      <div style={{ color: '#6B6F76', fontSize: 12, padding: '4px 0' }}>Chưa có bình luận nào.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                        {comments.map((c) => {
                          // Bình luận 2 cấp: gốc (small=false) và phản hồi (small=true); trả lời phản hồi vẫn nằm trong luồng của gốc.
                          const renderOne = (cm, small) => (
                            <div key={cm.id} id={`comment-${cm.id}`} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                              <span
                                aria-hidden="true"
                                style={{ width: small ? 22 : 26, height: small ? 22 : 26, borderRadius: '50%', background: cm.deleted ? '#D4D4D8' : getAvatarColor(cm.authorName || 'U'), color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: small ? 10 : 11, fontWeight: 600, flexShrink: 0, marginTop: 1 }}
                              >
                                {cm.deleted ? '' : getInitials(cm.authorName || 'U')}
                              </span>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                {cm.deleted ? (
                                  <div style={{ fontSize: 13, color: '#6B6F76', fontStyle: 'italic', lineHeight: '22px' }}>Bình luận này đã bị xóa</div>
                                ) : (
                                  <>
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                                      <span style={{ fontSize: 13, fontWeight: 500, color: '#1B1B1F' }}>{cm.authorName || 'Người dùng'}</span>
                                      <span style={{ fontSize: 12, color: '#6B6F76' }}>
                                        {formatRelativeTime(cm.createdAt)}{cm.isEdited ? ' · đã sửa' : ''}
                                      </span>
                                    </div>

                                    {editingCommentId === cm.id ? (
                                      <div className="cm-box" style={{ marginTop: 6 }}>
                                        <MentionTextarea
                                          rows={3}
                                          value={editingCommentDraft}
                                          onChange={setEditingCommentDraft}
                                          members={members}
                                          excludeUserId={myId}
                                          autoFocus
                                          style={{ width: '100%', boxSizing: 'border-box', fontSize: 13, padding: '8px 12px', border: 0, outline: 'none', background: 'transparent', fontFamily: 'inherit', resize: 'vertical', display: 'block' }}
                                        />
                                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, padding: '6px 8px', borderTop: '1px solid #ECECEF' }}>
                                          <button type="button" className="cm-btn" onClick={() => setEditingCommentId(null)}>Hủy</button>
                                          <button type="button" className="cm-btn primary" onClick={() => handleSaveEditComment(cm.id)}>Lưu</button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div style={{ marginTop: 2, fontSize: 13, color: '#3C3F45', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                                        {renderMentions(cm.body, myId)}
                                      </div>
                                    )}

                                    {editingCommentId !== cm.id && (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
                                        {canComment && (
                                          <button type="button" className="cm-act" onClick={() => toggleReply(c, cm)}>
                                            Trả lời
                                          </button>
                                        )}
                                        {canEditComment(cm) && (
                                          <button
                                            type="button"
                                            className="cm-act"
                                            onClick={() => {
                                              setEditingCommentId(cm.id);
                                              setEditingCommentDraft(cm.body);
                                            }}
                                          >
                                            Sửa
                                          </button>
                                        )}
                                        {canDeleteComment(cm) && (
                                          <button
                                            type="button"
                                            className="cm-act danger"
                                            onClick={() => handleDeleteComment(cm.id, !small && (cm.replies || []).length > 0)}
                                          >
                                            Xóa
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </>
                                )}

                                {!small && cm.replies && cm.replies.length > 0 && (
                                  <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 14, paddingLeft: 12, borderLeft: '2px solid #ECECEF' }}>
                                    {cm.replies.length > VISIBLE_REPLIES && (
                                      <button
                                        type="button"
                                        className="cm-act"
                                        style={{ alignSelf: 'flex-start' }}
                                        onClick={() => setExpandedThreads((e) => ({ ...e, [cm.id]: !e[cm.id] }))}
                                      >
                                        {expandedThreads[cm.id] ? 'Thu gọn phản hồi' : `Xem thêm ${cm.replies.length - VISIBLE_REPLIES} phản hồi trước`}
                                      </button>
                                    )}
                                    {(expandedThreads[cm.id] ? cm.replies : cm.replies.slice(-VISIBLE_REPLIES)).map((reply) => renderOne(reply, true))}
                                  </div>
                                )}

                                {!small && replyParentId === cm.id && (
                                  <div className="cm-box" style={{ marginTop: 8 }}>
                                    <MentionTextarea
                                      rows={2}
                                      value={replyDraft}
                                      onChange={setReplyDraft}
                                      members={members}
                                      excludeUserId={myId}
                                      placeholder={`Trả lời ${replyTarget?.authorName || cm.authorName}… (gõ @ để nhắc tên)`}
                                      autoFocus
                                      style={{ width: '100%', boxSizing: 'border-box', fontSize: 13, padding: '8px 12px', border: 0, outline: 'none', background: 'transparent', fontFamily: 'inherit', resize: 'vertical', display: 'block' }}
                                    />
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, padding: '6px 8px', borderTop: '1px solid #ECECEF' }}>
                                      <button type="button" className="cm-btn" onClick={() => { setReplyParentId(null); setReplyTarget(null); }}>Hủy</button>
                                      <button type="button" className="cm-btn primary" onClick={() => handleAddReply(cm.id)} disabled={!replyDraft.trim()}>Phản hồi</button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                          return renderOne(c, false);
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: Attachments Dropzone (Step 5.4) */}
                {activeTab === 'attachments' && (
                  <div>
                    {/* Drag-and-drop Dropzone (cần ISSUE_EDIT) */}
                    {canEdit && (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingOver(true);
                      }}
                      onDragLeave={() => setIsDraggingOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingOver(false);
                        handleFileUpload(e.dataTransfer.files);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        border: `2px dashed ${isDraggingOver ? '#2563EB' : '#DCDCE1'}`,
                        backgroundColor: isDraggingOver ? '#F4F4F7' : '#FAFAFB',
                        borderRadius: 8,
                        padding: '24px 16px',
                        textAlign: 'center',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        marginBottom: 16,
                      }}
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        multiple
                        onChange={(e) => handleFileUpload(e.target.files)}
                        style={{ display: 'none' }}
                      />
                      <UploadCloud size={32} color="#2563EB" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#1B1B1F' }}>
                        {isUploadingFile ? 'Đang tải lên tệp...' : 'Kéo thả tệp vào đây hoặc Bấm để tải lên'}
                      </div>
                      <div style={{ fontSize: 11, color: '#6B6F76', marginTop: 4 }}>
                        Hỗ trợ hình ảnh (PNG, JPG, SVG), tài liệu PDF, DOCX, ZIP tối đa 50MB
                      </div>
                    </div>
                    )}

                    {/* Attachment List / Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                      {attachments.map((att) => {
                        const FIcon = getFileIcon(att.contentType, att.fileName);
                        const isImg = att.contentType?.startsWith('image/');
                        const canPreview = Boolean(getPreviewKind(att.fileName, att.contentType));
                        const openPreview = () => setPreviewAtt({ att, itemId: currentId });

                        return (
                          <div
                            key={att.id}
                            style={{
                              border: '1px solid #E6E6EA',
                              borderRadius: 8,
                              overflow: 'hidden',
                              backgroundColor: '#FFFFFF',
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            {isImg ? (
                              <div
                                style={{
                                  height: 100,
                                  backgroundColor: '#1B1B1F',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  overflow: 'hidden',
                                }}
                              >
                                <img
                                  src={att.fileUrl}
                                  alt={att.fileName}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              </div>
                            ) : canPreview ? (
                              <button
                                type="button"
                                onClick={openPreview}
                                aria-label={`Xem ${att.fileName}`}
                                title="Xem tệp"
                                style={{
                                  height: 60,
                                  border: 0,
                                  padding: 0,
                                  backgroundColor: '#F0F0F3',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                }}
                              >
                                <FIcon size={28} color="#6B6F76" />
                              </button>
                            ) : (
                              <div
                                style={{
                                  height: 60,
                                  backgroundColor: '#F0F0F3',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <FIcon size={28} color="#6B6F76" />
                              </div>
                            )}

                            <div style={{ padding: 10, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                              <div>
                                <div
                                  style={{
                                    fontSize: 12,
                                    fontWeight: 600,
                                    color: '#1B1B1F',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                  }}
                                  title={att.fileName}
                                >
                                  {att.fileName}
                                </div>
                                <div style={{ fontSize: 11, color: '#6B6F76', marginTop: 2 }}>
                                  {att.formattedFileSize} • {formatRelativeTime(att.uploadedAt)}
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 8, borderTop: '1px solid #F0F0F3', paddingTop: 6 }}>
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={openPreview}
                                    style={{
                                      border: 'none',
                                      background: 'transparent',
                                      padding: 0,
                                      color: '#2563EB',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 3,
                                      fontSize: 11,
                                      fontWeight: 600,
                                      fontFamily: 'inherit',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <Eye size={12} /> Xem
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDownloadAttachment(att)}
                                  disabled={downloadingAttId === att.id}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    padding: 0,
                                    color: '#2563EB',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 3,
                                    fontSize: 11,
                                    fontWeight: 600,
                                    fontFamily: 'inherit',
                                    cursor: downloadingAttId === att.id ? 'default' : 'pointer',
                                    opacity: downloadingAttId === att.id ? 0.55 : 1,
                                  }}
                                >
                                  <Download size={12} /> {downloadingAttId === att.id ? 'Đang tải…' : 'Tải về'}
                                </button>
                                {canDeleteAttachment(att) && (
                                <button
                                  onClick={() => handleDeleteAttachment(att.id)}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#B42318',
                                    cursor: 'pointer',
                                    padding: 2,
                                  }}
                                  title="Xóa tệp"
                                >
                                  <Trash2 size={13} />
                                </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* TAB 3: Audit Trail / History Timeline (Step 5.3) */}
                {activeTab === 'history' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {changelogs.length === 0 ? (
                      <div style={{ color: '#6B6F76', fontSize: 13, textAlign: 'center', padding: '16px 0' }}>
                        Chưa có lịch sử thay đổi nào được ghi nhận.
                      </div>
                    ) : (
                      changelogs.map((log) => (
                        <div
                          key={log.id}
                          style={{
                            padding: '10px 14px',
                            borderLeft: '3px solid #2563EB',
                            backgroundColor: '#FAFAFB',
                            borderRadius: '0 6px 6px 0',
                            fontSize: 12,
                            color: '#3C3F45',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontWeight: 600, color: '#1B1B1F' }}>{log.authorName || 'Người dùng'}</span>
                            <span style={{ fontSize: 11, color: '#6B6F76' }}>{formatRelativeTime(log.changedAt)}</span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span>đã thay đổi</span>
                            <span style={{ fontWeight: 600, color: '#1B1B1F', backgroundColor: '#E6E6EA', padding: '1px 6px', borderRadius: 4 }}>
                              {log.fieldDisplayName || log.fieldName}
                            </span>
                            {log.oldValue && (
                              <>
                                <span>từ</span>
                                <span style={{ color: '#B42318', textDecoration: 'line-through', backgroundColor: '#FDF6F5', padding: '1px 6px', borderRadius: 4 }}>
                                  {log.oldValue}
                                </span>
                              </>
                            )}
                            <span>thành</span>
                            <span style={{ color: '#059669', fontWeight: 600, backgroundColor: '#F4F4F7', padding: '1px 6px', borderRadius: 4 }}>
                              {log.newValue || '(trống)'}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* ─── Right Sidebar Column: Metadata & Attributes (36% Width) ─── */}
            <div
              style={{
                flex: '0 0 36%',
                padding: '24px 20px',
                overflowY: 'auto',
                backgroundColor: '#FAFAFA',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
              }}
            >
              {/* Status Section */}
              <div>
                <span style={{ fontSize: 12, color: '#6B6F76' }}>Trạng thái</span>
                <div style={{ position: 'relative', marginTop: 6 }}>
                  <button
                    onClick={() => !statusLocked && setShowStatusDropdown(!showStatusDropdown)}
                    disabled={statusLocked}
                    title={statusLockText || undefined}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1px solid #DCDCE1',
                      backgroundColor: statusLocked ? '#F4F4F6' : '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: statusLocked ? 'not-allowed' : 'pointer',
                      fontSize: 13,
                      fontWeight: 400,
                      color: statusLocked ? '#6B6F76' : '#1B1B1F',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: item?.statusColorHex || '#A0A3AA' }} />
                      {getStatusDisplayName(item?.statusName || 'Cần làm')}
                    </span>
                    <ChevronDown size={14} color="#6B6F76" />
                  </button>

                  {showStatusDropdown && !statusLocked && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        marginTop: 4,
                        backgroundColor: '#FFFFFF',
                        borderRadius: 6,
                        border: '1px solid #E6E6EA',
                        boxShadow: 'none',
                        zIndex: 20,
                        overflow: 'hidden',
                      }}
                    >
                      {item?.availableTransitions?.length > 0 ? (
                        item.availableTransitions.map((t) => {
                          const tId = t.transitionId || t.id;
                          const isDoneTransition = t.toStatusCategory === 'DONE' || t.toStatusName?.toUpperCase() === 'DONE';
                          const incompleteDescendants = (item?.descendants && item.descendants.length > 0 ? item.descendants : (item?.subtasks || [])).filter(
                            (st) => st.statusCategory !== 'DONE'
                          );
                          const hasIncompleteSubtasks = incompleteDescendants.length > 0;

                          return (
                            <div
                              key={tId}
                              onClick={() => {
                                if (isDoneTransition && hasIncompleteSubtasks) {
                                  setShowStatusDropdown(false);
                                  setPendingTransitionId(tId);
                                  setShowResolveSubtasksModal(true);
                                } else {
                                  handleExecuteTransition(tId, false);
                                }
                              }}
                              style={{
                                padding: '8px 12px',
                                fontSize: 13,
                                fontWeight: 600,
                                color: t.toStatusColorHex || '#1B1B1F',
                                cursor: 'pointer',
                                borderBottom: '1px solid #F0F0F3',
                                transition: 'background-color 0.15s ease',
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#FAFAFB')}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                              title={t.requiresApproval ? 'Bạn không phải Admin dự án: công việc sẽ ở trạng thái Tạm hoàn thành cho tới khi Admin xác nhận' : undefined}
                            >
                              {t.requiresApproval ? (
                                <>
                                  <div>{t.name} (→ Tạm hoàn thành)</div>
                                  <div style={{ fontSize: 11, fontWeight: 500, color: '#B45309', marginTop: 2 }}>
                                    Gửi yêu cầu – chờ Admin dự án xác nhận
                                  </div>
                                </>
                              ) : (
                                <>{t.name} (→ {getStatusDisplayName(t.toStatusName)})</>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div style={{ padding: 12, fontSize: 12, color: '#6B6F76', textAlign: 'center' }}>
                          Không có bước chuyển hợp lệ
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {statusLockText && <div style={{ marginTop: 6, fontSize: 12, color: '#6B6F76' }}>{statusLockText}</div>}
              </div>

              {/* "Tạm hoàn thành" – chờ Admin dự án xác nhận */}
              {item?.completionPending && item?.completionRequest && (
                <CompletionPendingPanel
                  request={item.completionRequest}
                  canConfirm={Boolean(item.canConfirmCompletion)}
                  isRequester={item.completionRequest.requestedBy === myId}
                  busy={completionBusy}
                  showRejectForm={showRejectForm}
                  rejectReason={rejectReason}
                  onRejectReasonChange={setRejectReason}
                  onToggleRejectForm={(v) => {
                    setShowRejectForm(v);
                    if (!v) setRejectReason('');
                  }}
                  onApprove={handleApproveCompletion}
                  onReject={handleRejectCompletion}
                  onCancel={handleCancelCompletion}
                />
              )}

              {/* Priority Section */}
              <div>
                <span style={{ fontSize: 12, color: '#6B6F76' }}>Độ ưu tiên</span>
                <div style={{ position: 'relative', marginTop: 6 }}>
                  <button
                    onClick={() => canEdit && setShowPriorityDropdown(!showPriorityDropdown)}
                    disabled={!canEdit}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #DCDCE1',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontSize: 13,
                      fontWeight: 400,
                      color: '#1B1B1F',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <PriorityBadge priority={item?.priority} />
                      <span style={{ fontSize: 12, color: '#6B6F76' }}>{priorityInfo.subLabel}</span>
                    </div>
                    <ChevronDown size={14} color="#6B6F76" />
                  </button>

                  {showPriorityDropdown && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        marginTop: 4,
                        backgroundColor: '#FFFFFF',
                        borderRadius: 8,
                        border: '1px solid #E6E6EA',
                        boxShadow: 'none',
                        zIndex: 20,
                        overflow: 'hidden',
                      }}
                    >
                      {Object.keys(PRIORITY_CONFIG).map((pKey) => {
                        const pConf = PRIORITY_CONFIG[pKey];
                        const isCurrent = item?.priority === pKey;
                        return (
                          <div
                            key={pKey}
                            onClick={() => handleUpdatePriority(pKey)}
                            style={{
                              padding: '9px 12px',
                              fontSize: 13,
                              fontWeight: isCurrent ? 500 : 400,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              backgroundColor: isCurrent ? '#F4F5FB' : 'transparent',
                              color: '#1B1B1F',
                              borderBottom: '1px solid #F0F0F3',
                              transition: 'background-color 0.1s ease',
                            }}
                            onMouseEnter={(e) => {
                              if (!isCurrent) e.currentTarget.style.backgroundColor = '#FAFAFB';
                            }}
                            onMouseLeave={(e) => {
                              if (!isCurrent) e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <PriorityBadge priority={pKey} />
                              <span style={{ fontSize: 11, color: '#6B6F76' }}>{pConf.subLabel}</span>
                            </div>
                            {isCurrent && <Check size={14} color="#2563EB" />}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Assignee Section */}
              <div>
                <span style={{ fontSize: 12, color: '#6B6F76' }}>Người thực hiện</span>
                <div style={{ marginTop: 6 }}>
                  <MemberSelect
                    members={members}
                    value={item?.assigneeId || ''}
                    onChange={handleUpdateAssignee}
                    disabled={!canAssign}
                    placeholder="Chưa phân công"
                  />
                </div>
                {!canAssign && canTransition && item && (!item.assigneeId || item.assigneeId === myId) && (
                  <button
                    type="button"
                    onClick={() => handleUpdateAssignee(item.assigneeId ? null : myId)}
                    style={{ marginTop: 6, border: 0, background: 'none', padding: 0, color: '#2563EB', fontSize: 12, cursor: 'pointer' }}
                  >
                    {item.assigneeId ? 'Bỏ nhận việc' : 'Nhận việc này'}
                  </button>
                )}
              </div>

              {/* Development Section (GitHub): ẩn khi dự án chưa liên kết repo */}
              {item?.id && (
                <DevelopmentPanel
                  key={item.id}
                  itemId={item.id}
                  githubLinks={item.githubLinks || []}
                  canEdit={can('ISSUE_EDIT')}
                  labelStyle={{ fontSize: 12, color: '#6B6F76' }}
                />
              )}

              {/* Due Date Section */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, color: '#6B6F76' }}>Hạn chót</span>
                  {isOverdue && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 12,
                        color: '#B42318',
                      }}
                    >
                      <AlertCircle size={10} /> Quá hạn
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={item?.dueDate || ''}
                  disabled={!canEdit}
                  onChange={(e) => handleUpdateDueDate(e.target.value)}
                  style={{
                    width: '100%',
                    marginTop: 6,
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: `1px solid ${isOverdue ? '#B42318' : '#DCDCE1'}`,
                    backgroundColor: isOverdue ? '#FDF6F5' : '#FFFFFF',
                    fontSize: 13,
                    fontWeight: 400,
                    color: isOverdue ? '#B42318' : '#1B1B1F',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Story Points */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, color: '#6B6F76' }}>Điểm ước lượng</span>
                  <StoryPointsHelpTooltip size={12} align="sidebar" />
                </div>
                {item?.hierarchyLevel === 1 || item?.typeCode === 'EPIC' ? (
                  <div>
                    <input
                      type="text"
                      disabled
                      value={`${item?.doneStoryPoints || 0} / ${item?.totalStoryPoints || 0} điểm`}
                      title="Hạng mục lớn tự động tính điểm từ các công việc con"
                      style={{
                        width: '100%',
                        marginTop: 6,
                        padding: '8px 12px',
                        borderRadius: 6,
                        border: '1px solid #E6E6EA',
                        fontSize: 13,
                        fontWeight: 400,
                        color: '#6B6F76',
                        backgroundColor: '#F4F4F7',
                        cursor: 'not-allowed',
                        boxSizing: 'border-box',
                      }}
                    />
                    <div style={{ fontSize: 12, color: '#6B6F76', marginTop: 4 }}>
                      Tự động tính từ các công việc con
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: 6 }}>
                    <StoryPointsPicker
                      value={item?.storyPoints}
                      onChange={(val) => handleUpdateStoryPoints(val)}
                      disabled={!canEdit}
                      max={parentBudget ? parentBudget.remaining : null}
                      min={minPointsFromChildren > 0 ? minPointsFromChildren : null}
                      align="right"
                    />
                    {(parentBudget || minPointsFromChildren > 0) && (
                      <div style={{ fontSize: 12, color: '#6B6F76', marginTop: 4 }}>
                        {parentBudget
                          ? childBudgetHint(parentBudget)
                          : `Tối thiểu ${formatPoints(minPointsFromChildren)} điểm (tổng điểm các công việc con)`}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Time Tracking Section (Step 5.5 Roll-up) */}
              <div>
                <span style={{ fontSize: 12, color: '#6B6F76' }}>Theo dõi thời gian</span>
                <div style={{ marginTop: 6, padding: '10px 12px', backgroundColor: '#FAFAFB', borderRadius: 6, border: '1px solid #E6E6EA', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ color: '#6B6F76' }}>Đã thực hiện:</span>
                    <strong style={{ color: '#1B1B1F', fontWeight: 500 }}>
                      {Math.round(((item?.timeSpentSeconds || 0) / 3600) * 10) / 10} giờ
                    </strong>
                  </div>
                  {item?.subtasks && item.subtasks.length > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: '#2563EB' }}>
                      <span>Tổng cộng dồn (Gồm công việc con):</span>
                      <strong>
                        {Math.round(((item?.totalTimeSpentSeconds || 0) / 3600) * 10) / 10} giờ
                      </strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#6B6F76' }}>Ước lượng còn lại:</span>
                    <strong style={{ color: '#1B1B1F' }}>
                      {Math.round(((item?.remainingEstimateSeconds || 0) / 3600) * 10) / 10} giờ
                    </strong>
                  </div>
                </div>
              </div>

              {/* Sprint info */}
              <div>
                <span style={{ fontSize: 12, color: '#6B6F76' }}>Giai đoạn làm việc</span>
                {/* Sub-task di theo Sprint cua cong viec cha nen khong cho doi rieng */}
                {item?.hierarchyLevel === -1 || !canManageSprint || sprints.length === 0 ? (
                  <div
                    title={
                      item?.hierarchyLevel === -1
                        ? 'Công việc con đi theo giai đoạn của công việc cha'
                        : undefined
                    }
                    style={{
                      marginTop: 6,
                      padding: '8px 12px',
                      backgroundColor: '#F4F4F7',
                      borderRadius: 6,
                      border: '1px solid #DCDCE1',
                      fontSize: 13,
                      fontWeight: 400,
                      color: '#1B1B1F',
                    }}
                  >
                    {item?.sprintName || (item?.inBacklog ? 'Kho việc' : 'Không thuộc giai đoạn')}
                  </div>
                ) : (
                  <div style={{ marginTop: 6 }}>
                    <CustomSelect
                      value={item?.sprintId || (item?.inBacklog ? 'BACKLOG' : '')}
                      onChange={(val) => handleUpdateSprint(val || null)}
                      options={[
                        { value: '', label: 'Không thuộc giai đoạn (trên bảng)' },
                        { value: 'BACKLOG', label: 'Kho việc' },
                        ...sprints
                          .filter((sp) => sp.state !== 'CLOSED')
                          .map((sp) => ({
                            value: sp.id,
                            label: sp.name,
                            badge: <span style={{ fontSize: 12, color: '#6B6F76', whiteSpace: 'nowrap', flexShrink: 0 }}>{sp.state === 'ACTIVE' ? 'Đang chạy' : 'Kế hoạch'}</span>,
                          })),
                      ]}
                      placeholder="Không thuộc giai đoạn (trên bảng)"
                    />
                  </div>
                )}
              </div>

              {/* Component & Version */}
              {item?.componentName && (
                <div>
                  <span style={{ fontSize: 12, color: '#6B6F76' }}>Thành phần</span>
                  <div style={{ marginTop: 4, fontSize: 13, color: '#3C3F45' }}>
                    {item.componentName}
                  </div>
                </div>
              )}

              {/* Dates */}
              <div style={{ borderTop: '1px solid #E6E6EA', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#6B6F76' }}>
                <div>Ngày tạo: {item?.createdAt?.substring(0, 10)}</div>
                <div>Cập nhật: {item?.updatedAt?.substring(0, 10)}</div>
              </div>
            </div>
          </div>
        )}

        {/* ─── Xem tệp đính kèm (PDF / DOCX): lớp trên cùng, đóng lại về modal công việc này ─── */}
        {previewAtt && previewAtt.itemId === currentId && (
          <AttachmentPreviewModal
            key={previewAtt.att.id}
            attachment={previewAtt.att}
            onClose={() => setPreviewAtt(null)}
          />
        )}

        {/* ─── Liên kết công việc ─── */}
        {showLinkModal && (
          <ModalShell
            title="Liên kết công việc"
            onClose={() => setShowLinkModal(false)}
            busy={isCreatingLink}
            zIndex={60}
            footer={
              <ModalFooter>
                <SecondaryButton onClick={() => setShowLinkModal(false)} disabled={isCreatingLink}>Hủy</SecondaryButton>
                <PrimaryButton onClick={handleCreateLink} disabled={!selectedTargetItem || Boolean(selectedTargetProblem) || isCreatingLink}>
                  {isCreatingLink ? 'Đang tạo…' : 'Liên kết'}
                </PrimaryButton>
              </ModalFooter>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 300 }}>
              <Field
                label="Loại quan hệ"
                hint={linkRelationType === 'BLOCKS'
                  ? `${item?.code} phải xong trước thì công việc được chọn bên dưới mới được chuyển sang Đang thực hiện / Hoàn thành.`
                  : undefined}
              >
                <CustomSelect
                  value={linkRelationType}
                  onChange={(val) => setLinkRelationType(val)}
                  options={LINK_TYPE_OPTIONS.map(({ value, label }) => ({ value, label }))}
                />
                <button
                  type="button"
                  onClick={() => setShowLinkTypeHelp((v) => !v)}
                  aria-expanded={showLinkTypeHelp}
                  style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, cursor: 'pointer', color: '#2563EB', fontSize: 12, fontFamily: 'inherit' }}
                >
                  {showLinkTypeHelp ? 'Ẩn giải thích' : 'Giải thích các loại'}
                </button>
                {showLinkTypeHelp && (
                  <div role="radiogroup" aria-label="Loại quan hệ" style={{ border: '1px solid #E6E6EA', borderRadius: 8 }}>
                    {LINK_TYPE_OPTIONS.map((opt, i) => {
                      const active = opt.value === linkRelationType;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setLinkRelationType(opt.value)}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', border: 0, borderTop: i === 0 ? 0 : '1px solid #ECECEF', background: active ? '#F4F5FB' : '#FFFFFF', cursor: 'pointer', fontFamily: 'inherit' }}
                        >
                          <span style={{ display: 'block', fontSize: 13, fontWeight: active ? 500 : 400, color: '#1B1B1F' }}>{opt.label}</span>
                          <span style={{ display: 'block', fontSize: 12, lineHeight: 1.45, color: opt.warning ? '#B45309' : '#6B6F76' }}>{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Field>

              <Field
                label="Công việc cần liên kết"
                htmlFor="link-search"
                hint={hasHiddenLinkCandidates ? `Đã ẩn ${hiddenLinkNotes.join('; ')}.` : undefined}
              >
                <div style={{ position: 'relative' }}>
                  <Search size={13} color="#6B6F76" aria-hidden="true" style={{ position: 'absolute', left: 9, top: 9 }} />
                  <input
                    id="link-search"
                    className="ms-in"
                    type="text"
                    data-autofocus
                    value={linkSearchQuery}
                    onChange={(e) => handleSearchLinkCandidates(e.target.value)}
                    placeholder="Nhập mã hoặc tiêu đề"
                    style={{ paddingLeft: 28 }}
                  />
                </div>
                {visibleLinkCandidates.length > 0 && (
                  <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid #E6E6EA', borderRadius: 8 }}>
                    {visibleLinkCandidates.map((candidate, i) => (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => {
                          setSelectedTargetItem(candidate);
                          setLinkSearchQuery(`${candidate.code} - ${candidate.summary}`);
                          setLinkSearchResults([]);
                        }}
                        style={{ display: 'block', width: '100%', minHeight: 44, padding: '6px 12px', border: 0, borderTop: i === 0 ? 0 : '1px solid #ECECEF', background: '#FFFFFF', textAlign: 'left', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}
                      >
                        <span style={{ display: 'flex', gap: 10 }}>
                          <span style={{ fontWeight: 600, color: '#2563EB', whiteSpace: 'nowrap', flexShrink: 0 }}>{candidate.code}</span>
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#1B1B1F' }}>{candidate.summary}</span>
                        </span>
                        <span style={{ display: 'block', fontSize: 12, color: '#6B6F76', minWidth: 0 }}>{describeLinkCandidate(candidate)}</span>
                      </button>
                    ))}
                  </div>
                )}
                {linkSearchQuery.trim() && !selectedTargetItem && visibleLinkCandidates.length === 0 && (
                  <div role="status" style={{ fontSize: 12, color: '#6B6F76' }}>
                    {isSearchingLinks
                      ? 'Đang tìm…'
                      : hasHiddenLinkCandidates
                        ? 'Không còn công việc nào có thể chọn'
                        : 'Không có công việc đang mở nào khớp mã hoặc tiêu đề'}
                  </div>
                )}
              </Field>

              {selectedTargetItem && (
                <div style={{ fontSize: 12, color: '#3C3F45' }}>
                  <div>Đã chọn: <b style={{ fontWeight: 600 }}>{selectedTargetItem.code}</b> · {selectedTargetItem.summary}</div>
                  <div style={{ color: '#6B6F76' }}>{describeLinkCandidate(selectedTargetItem)}</div>
                  {selectedTargetProblem && (
                    <div role="alert" style={{ color: '#B42318', marginTop: 4 }}>{selectedTargetProblem}</div>
                  )}
                </div>
              )}
            </div>
          </ModalShell>
        )}

        <ConfirmModal
          isOpen={!!confirmReq}
          title={confirmReq?.title}
          message={confirmReq?.message}
          confirmText={confirmReq?.confirmText}
          onConfirm={() => closeConfirm(true)}
          onCancel={() => closeConfirm(false)}
        />

        {/* ─── Resolve Subtasks Modal (Step 5.5) ─── */}
        <ResolveSubtasksModal
          isOpen={showResolveSubtasksModal}
          parentCode={item?.code}
          parentSummary={item?.summary}
          parentHierarchyLevel={item?.hierarchyLevel}
          subtasks={item?.descendants && item.descendants.length > 0 ? item.descendants : (item?.subtasks || [])}
          loading={isResolvingSubtasks}
          onConfirm={() => handleExecuteTransition(pendingTransitionId, true)}
          onCancel={() => {
            setShowResolveSubtasksModal(false);
            setPendingTransitionId(null);
          }}
        />
      </div>
    </ModalShell>
  );
}
