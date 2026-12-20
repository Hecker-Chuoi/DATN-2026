package com.datn.workservice.service;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.repository.WorkItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Điểm ước lượng của công việc cha là "ngân sách" chia cho các công việc con:
 * tổng điểm các công việc con (chưa xoá) không được vượt điểm của công việc cha.
 * <p>
 * Ví dụ cha 13 điểm: con thứ nhất 8 thì con kế tiếp tối đa 5; cha chưa có điểm thì con chưa được gán điểm.
 * Mọi đường ghi điểm (tạo mới, sửa điểm, đổi cha, đổi điểm của cha) đều phải đi qua lớp này.
 * Khoá dòng cha trong lúc kiểm tra để hai request đồng thời không cùng vượt ngân sách.
 */
@Component
@RequiredArgsConstructor
public class StoryPointBudgetValidator {

    private final WorkItemRepository workItemRepository;

    /**
     * Kiểm tra gán {@code childPoints} điểm cho một công việc con dưới {@code parentId}.
     *
     * @param childId id công việc con đang sửa (null khi đang tạo mới) — được loại khỏi tổng "các con còn lại"
     */
    public void validateChild(UUID parentId, UUID childId, BigDecimal childPoints) {
        if (parentId == null || childPoints == null || childPoints.signum() <= 0) {
            return; // chưa ước lượng hoặc 0 điểm: không dùng ngân sách của cha
        }

        WorkItem parent = workItemRepository.findByIdForUpdate(parentId)
                .orElseThrow(() -> new ResourceNotFoundException("Parent WorkItem not found with ID: " + parentId));
        BigDecimal parentPoints = nz(parent.getStoryPoints());

        if (parentPoints.signum() <= 0) {
            throw new BadRequestException("Công việc cha " + parent.getCode()
                    + " chưa có điểm ước lượng. Hãy ước lượng điểm cho công việc cha trước, rồi chia điểm cho các công việc con.");
        }

        BigDecimal usedByOthers = totalOfChildren(parentId, childId);
        BigDecimal remaining = parentPoints.subtract(usedByOthers);

        if (remaining.signum() <= 0) {
            throw new BadRequestException("Công việc cha " + parent.getCode() + " (" + plain(parentPoints)
                    + " điểm) đã chia hết cho các công việc con khác, không còn điểm để gán thêm.");
        }
        if (childPoints.compareTo(remaining) > 0) {
            throw new BadRequestException("Điểm công việc con (" + plain(childPoints) + ") vượt phần còn lại của công việc cha "
                    + parent.getCode() + ": còn tối đa " + plain(remaining) + " điểm ("
                    + plain(parentPoints) + " điểm của cha, các công việc con khác đã dùng " + plain(usedByOthers) + " điểm).");
        }
    }

    /**
     * Kiểm tra đặt điểm của công việc cha thành {@code newParentPoints}: không được nhỏ hơn tổng điểm các con hiện có.
     */
    public void validateParent(UUID parentId, BigDecimal newParentPoints) {
        if (parentId == null) {
            return;
        }
        workItemRepository.findByIdForUpdate(parentId)
                .orElseThrow(() -> new ResourceNotFoundException("WorkItem not found with ID: " + parentId));

        BigDecimal childTotal = totalOfChildren(parentId, null);
        if (nz(newParentPoints).compareTo(childTotal) < 0) {
            throw new BadRequestException("Điểm của công việc cha (" + plain(nz(newParentPoints))
                    + ") không thể nhỏ hơn tổng điểm các công việc con (" + plain(childTotal) + " điểm).");
        }
    }

    /** Tổng điểm các công việc con chưa xoá, bỏ qua {@code excludeChildId} nếu có. */
    private BigDecimal totalOfChildren(UUID parentId, UUID excludeChildId) {
        return workItemRepository.findByParentIdAndDeletedAtIsNull(parentId).stream()
                .filter(c -> excludeChildId == null || !excludeChildId.equals(c.getId()))
                .map(WorkItem::getStoryPoints)
                .filter(sp -> sp != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }

    private static String plain(BigDecimal v) {
        return v.signum() == 0 ? "0" : v.stripTrailingZeros().toPlainString();
    }
}
