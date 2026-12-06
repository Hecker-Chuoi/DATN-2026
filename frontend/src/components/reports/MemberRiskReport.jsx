import { useEffect, useState } from 'react';
import { progressApi } from '../../api.js';
import { SURFACE } from '../../constants/jiraTokens.js';
import { formatDate } from '../../utils/progress.js';
import { fmtNum, memberName, riskToken } from '../../utils/workloadRisk.js';
import ReportMetricCard from './ReportMetricCard.jsx';
import MemberRiskBars from './MemberRiskBars.jsx';
import DprTimelineChart from './DprTimelineChart.jsx';
import MemberTaskTable from './MemberTaskTable.jsx';
import ProductivityTerm from './ProductivityTerm.jsx';

/**
 * Tab "Nguy cơ chậm tiến độ" của trang Báo cáo: phân tích khối lượng còn lại, năng lực dự kiến và
 * DPR (Deadline Pressure Ratio) của từng thành viên. Toàn bộ số liệu do backend tính tại thời điểm gọi;
 * tải lại khi refreshKey đổi để phản ánh thay đổi Người thực hiện / Ước lượng / Trạng thái / Hạn chót.
 */
export default function MemberRiskReport({ projectId, refreshKey, onOpenItem }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await progressApi.getMembers(projectId);
        if (cancelled) return;
        setData(res?.data ?? null);
        setError(false);
      } catch (err) {
        console.warn('Không tải được phân tích nguy cơ theo thành viên:', err);
        if (!cancelled) setError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, refreshKey]);

  if (error && !data) return <div style={centered}>Không tải được phân tích nguy cơ theo thành viên.</div>;
  if (!data) return <div style={centered}>Đang phân tích khối lượng công việc...</div>;
  if (data.template) return <div style={centered}>Đây là dự án mẫu, không theo dõi tiến độ.</div>;

  const t = data.thresholds || {};
  const watchRatio = Number(t.watchRatio ?? 0.8);
  const highRatio = Number(t.highRatio ?? 1);
  const members = data.members || [];
  const selected = members.find((m) => m.userId === selectedId) || null;
  const s = data.summary || {};
  const un = data.unassigned || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <ReportMetricCard
          label="Thành viên có nguy cơ"
          value={`${s.atRiskMembers ?? 0} / ${s.memberCount ?? 0}`}
          tone={s.atRiskMembers > 0 ? 'warning' : 'positive'}
          sub={<>Quá hạn hoặc <ProductivityTerm>năng suất</ProductivityTerm> vượt ngưỡng</>}
        />
        <ReportMetricCard
          label="Công việc quá hạn"
          value={s.overdueItems ?? 0}
          tone={s.overdueItems > 0 ? 'warning' : 'neutral'}
        />
        <ReportMetricCard label="Công việc nguy cơ cao" value={s.highRiskItems ?? 0} tone={s.highRiskItems > 0 ? 'warning' : 'neutral'} />
        <ReportMetricCard label="Điểm còn lại" value={`${fmtNum(s.remainingPoints)} điểm`} tone="info" />
        <ReportMetricCard
          label="Thiếu dữ liệu"
          value={`${s.unestimatedItems ?? 0} · ${s.noDueDateItems ?? 0}`}
          sub="Chưa ước lượng · Chưa có hạn"
        />
      </div>

      {un.openItems > 0 && (
        <div style={notice}>
          {un.openItems} công việc chưa giao cho ai ({fmtNum(un.remainingPoints)} điểm
          {un.overdueItems > 0 ? `, ${un.overdueItems} đã quá hạn` : ''}) không được tính vào áp lực của thành viên nào.
        </div>
      )}

      <section style={box}>
        <Title
          title="Phân bổ khối lượng theo mức nguy cơ"
          note={<><ProductivityTerm /> &gt; {fmtNum(highRatio, 2)}: nguy cơ cao · &gt; {fmtNum(watchRatio, 2)}: cần theo dõi</>}
        />
        <MemberRiskBars members={members} selectedId={selectedId} onSelect={setSelectedId} highRatio={highRatio} />
      </section>

      <section style={box}>
        <Title
          title={selected ? `Áp lực deadline — ${memberName(selected)}` : 'Áp lực deadline theo thời gian'}
          note={<><ProductivityTerm /> = khối lượng còn lại đến mốc / năng lực dự kiến đến mốc</>}
        />
        <DprTimelineChart members={members} selectedId={selectedId} watchRatio={watchRatio} highRatio={highRatio} />
      </section>

      {selected ? (
        <MemberDetail member={selected} thresholds={t} onOpenItem={onOpenItem} onClose={() => setSelectedId(null)} />
      ) : (
        members.length > 0 && (
          <div style={{ fontSize: 12, color: SURFACE.textMuted }}>
            Chọn một thành viên trên biểu đồ để xem danh sách công việc và nguyên nhân rủi ro.
          </div>
        )
      )}

      <div style={{ fontSize: 11, color: SURFACE.textLight, lineHeight: 1.6 }}>
        Số liệu tính đến ngày {formatDate(data.asOf)}. Chỉ tính công việc cấp tiêu chuẩn (không tính hạng mục lớn và
        công việc con để tránh trùng), bỏ việc đã xong hoặc đã hủy. Năng lực = điểm hoàn thành trong {t.historyDays} ngày
        gần nhất chia cho số ngày làm việc (thứ Hai – thứ Sáu); thành viên chưa đủ {t.minHistoryItems} việc có điểm
        dùng năng lực mặc định {fmtNum(t.defaultPointsPerDay)} điểm/ngày. Năng suất (DPR) là chỉ báo áp lực khối lượng, không phải
        xác suất trễ hạn.
      </div>
    </div>
  );
}

function MemberDetail({ member, thresholds, onOpenItem, onClose }) {
  const level = riskToken(member.level);
  return (
    <section style={box}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: SURFACE.text }}>{memberName(member)}</h3>
        <span style={{
          padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700,
          color: level.color === '#FFAB00' ? '#974F0C' : level.color, backgroundColor: level.bg,
        }}
        >
          {level.label}
        </span>
        <span style={{ fontSize: 12, color: SURFACE.textMuted }}>
          {member.totalItems} việc · {member.doneItems} xong · {member.inProgressItems} đang làm · {member.todoItems} chưa bắt đầu
        </span>
        <button type="button" onClick={onClose} style={closeBtn}>Bỏ chọn</button>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <ReportMetricCard
          label="Năng lực dự kiến"
          value={`${fmtNum(member.capacityPerDay, 2)} điểm/ngày`}
          sub={member.capacitySource === 'HISTORY'
            ? `Từ ${fmtNum(member.historyPoints)} điểm / ${member.historyItems} việc trong ${thresholds.historyDays} ngày`
            : 'Năng lực mặc định (chưa đủ lịch sử)'}
          tone={member.capacitySource === 'HISTORY' ? 'info' : 'warning'}
        />
        <ReportMetricCard
          label={<ProductivityTerm>Năng suất lớn nhất</ProductivityTerm>}
          value={member.maxDpr != null ? fmtNum(member.maxDpr, 2) : '—'}
          sub={member.maxDprDate ? `Tại mốc ${formatDate(member.maxDprDate)}` : 'Chưa có mốc để tính'}
          tone={member.maxDpr != null && Number(member.maxDpr) > Number(thresholds.highRatio ?? 1) ? 'warning' : 'neutral'}
        />
        <ReportMetricCard label="Điểm còn lại" value={`${fmtNum(member.remainingPoints)} điểm`} />
      </div>

      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: SURFACE.text, marginBottom: 4 }}>Nguyên nhân</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: SURFACE.text, lineHeight: 1.6 }}>
          {(member.reasons || []).map((r) => <li key={r}>{r}</li>)}
        </ul>
      </div>

      <MemberTaskTable tasks={member.tasks} onOpenItem={onOpenItem} />
    </section>
  );
}

function Title({ title, note }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: SURFACE.text }}>{title}</h3>
      {note && (
        <span style={{ fontSize: 11, color: SURFACE.textMuted, backgroundColor: SURFACE.track, padding: '2px 8px', borderRadius: 999 }}>
          {note}
        </span>
      )}
    </div>
  );
}

const centered = { padding: 48, textAlign: 'center', color: SURFACE.textMuted, fontSize: 13 };
const box = { border: `1px solid ${SURFACE.border}`, borderRadius: 10, padding: '14px 16px', backgroundColor: '#FFFFFF' };
const notice = {
  fontSize: 12, color: '#92400E', backgroundColor: '#FFFBEB', border: '1px solid #FCD34D',
  borderRadius: 8, padding: '8px 12px',
};
const closeBtn = {
  marginLeft: 'auto', border: `1px solid ${SURFACE.border}`, background: '#FFFFFF', borderRadius: 6,
  padding: '4px 10px', fontSize: 12, cursor: 'pointer', color: SURFACE.textMuted,
};
