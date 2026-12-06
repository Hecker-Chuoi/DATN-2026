import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useProjectContext } from '../context/ProjectContext.jsx';
import { progressApi } from '../api.js';
import { SURFACE } from '../constants/jiraTokens.js';
import { formatDate } from '../utils/progress.js';
import ProgressHeader from '../components/progress/ProgressHeader.jsx';
import StatTiles from '../components/progress/StatTiles.jsx';
import StageSummary from '../components/progress/StageSummary.jsx';
import EpicProgressList from '../components/progress/EpicProgressList.jsx';
import AttentionList from '../components/progress/AttentionList.jsx';
import DistributionChart from '../components/progress/DistributionChart.jsx';

/**
 * Route /overview (tab mặc định): tiến độ và tình trạng dự án.
 * Toàn bộ số liệu lấy từ một API (GET /projects/{id}/progress), tải lại khi refreshKey đổi
 * (tạo / sửa công việc trong modal).
 */
export default function ProjectOverviewPage() {
  const { projectId, refreshKey, openItemDetail, openCreateItem, canCreateIssue, isAdmin } = useProjectContext();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  // Tải lần đầu, khi bấm Thử lại, và tải ngầm khi refreshKey đổi (giữ số liệu cũ trong lúc chờ).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await progressApi.getProject(projectId);
        if (cancelled) return;
        setData(res?.data ?? null);
        setError(false);
      } catch (err) {
        console.warn('Không tải được tiến độ dự án:', err);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, refreshKey, retryTick]);

  const retry = () => {
    setLoading(true);
    setRetryTick((t) => t + 1);
  };

  const openBoard = (filter) => navigate(`../board?filter=${filter}`);

  if (loading && !data) return <Skeleton />;
  if (error && !data) {
    return (
      <div style={centered}>
        Không tải được tiến độ dự án.{' '}
        <button onClick={retry} style={linkBtn}>Thử lại</button>
      </div>
    );
  }
  if (!data) return null;

  if (data.template) {
    return <div style={{ ...page, ...banner }}>Đây là dự án mẫu, không theo dõi tiến độ.</div>;
  }

  if (data.metrics.totalItems === 0 && data.metrics.canceledItems === 0) {
    return (
      <div style={{ ...centered, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: SURFACE.text }}>Dự án chưa có công việc nào.</div>
        <div>Hãy tạo công việc đầu tiên để bắt đầu theo dõi tiến độ.</div>
        {canCreateIssue && (
          <button onClick={() => openCreateItem()} style={primaryBtn}>
            <Plus size={14} /> Tạo công việc
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={page}>
      <ProgressHeader data={data} canEditDates={isAdmin} onSetEndDate={() => navigate('../workflow')} />
      <StatTiles data={data} onOpenBoard={openBoard} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {data.usesStages && (
            <StageSummary
              stages={data.stages}
              backlogCount={data.backlogCount}
              onOpenPlan={() => navigate('../backlog')}
            />
          )}
          <EpicProgressList epics={data.epics} onOpenItem={openItemDetail} />
          <DistributionChart data={data} />
        </div>
        <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <AttentionList
            overdue={data.overdue}
            dueSoon={data.dueSoon}
            noDueDateCount={data.noDueDateCount}
            onOpenItem={openItemDetail}
          />
        </div>
      </div>

      <div style={{ fontSize: 11, color: SURFACE.textLight }}>Số liệu tính đến ngày {formatDate(data.asOf)}.</div>
    </div>
  );
}

function Skeleton() {
  const block = (h) => ({ height: h, borderRadius: 10, backgroundColor: SURFACE.track });
  return (
    <div style={page}>
      <div style={block(120)} />
      <div style={block(76)} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ ...block(260), flex: '1 1 520px' }} />
        <div style={{ ...block(260), flex: '1 1 340px' }} />
      </div>
    </div>
  );
}

const page = { flex: 1, overflowY: 'auto', padding: '16px 24px 40px 24px', display: 'flex', flexDirection: 'column', gap: 14 };
const centered = { padding: 48, textAlign: 'center', color: SURFACE.textMuted, fontSize: 13 };
const banner = { color: '#92400E', fontSize: 13 };
const linkBtn = { border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer', fontSize: 13 };
const primaryBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 6, border: 'none',
  backgroundColor: '#2563EB', color: '#FFFFFF', fontSize: 13, fontWeight: 600, cursor: 'pointer',
};
