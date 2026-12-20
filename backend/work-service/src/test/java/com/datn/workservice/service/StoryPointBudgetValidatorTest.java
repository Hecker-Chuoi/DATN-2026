package com.datn.workservice.service;

import com.datn.common.exception.BadRequestException;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.repository.WorkItemRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StoryPointBudgetValidatorTest {

    @Mock
    private WorkItemRepository workItemRepository;

    private StoryPointBudgetValidator validator;

    private final UUID parentId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        validator = new StoryPointBudgetValidator(workItemRepository);
    }

    private WorkItem parent(String points) {
        return WorkItem.builder().id(parentId).code("DA-1")
                .storyPoints(points == null ? null : new BigDecimal(points)).build();
    }

    private WorkItem child(UUID id, String points) {
        return WorkItem.builder().id(id).code("DA-" + id.toString().substring(0, 4)).parentId(parentId)
                .storyPoints(points == null ? null : new BigDecimal(points)).build();
    }

    private void givenParent(String points, WorkItem... children) {
        when(workItemRepository.findByIdForUpdate(parentId)).thenReturn(Optional.of(parent(points)));
        when(workItemRepository.findByParentIdAndDeletedAtIsNull(parentId)).thenReturn(List.of(children));
    }

    @Test
    @DisplayName("Cha 13 điểm, chưa có con: con đầu tiên được lấy đủ 13 điểm nhưng không được 14")
    void firstChildMayTakeWholeBudget() {
        givenParent("13");

        assertThatCode(() -> validator.validateChild(parentId, null, new BigDecimal("13"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("14")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("còn tối đa 13 điểm");
    }

    @Test
    @DisplayName("Cha 13, con đã có 8: con kế tiếp tối đa 5")
    void secondChildLimitedToRemaining() {
        givenParent("13", child(UUID.randomUUID(), "8"));

        assertThatCode(() -> validator.validateChild(parentId, null, new BigDecimal("5"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("8")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("còn tối đa 5 điểm");
        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("5.01")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("Cộng dồn nhiều con: 8 + 3 = 11 thì con kế tiếp tối đa 2")
    void accumulatesAcrossChildren() {
        givenParent("13", child(UUID.randomUUID(), "8"), child(UUID.randomUUID(), "3"), child(UUID.randomUUID(), null));

        assertThatCode(() -> validator.validateChild(parentId, null, new BigDecimal("2"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("3")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("còn tối đa 2 điểm");
    }

    @Test
    @DisplayName("Đã chia hết: không con nào được thêm điểm")
    void exhaustedBudgetRejectsAnyPositivePoints() {
        givenParent("13", child(UUID.randomUUID(), "8"), child(UUID.randomUUID(), "5"));

        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("1")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("đã chia hết");
    }

    @Test
    @DisplayName("Sửa điểm của chính con đó: loại điểm cũ của nó khỏi tổng (8 -> 10 khi cha 13 và con khác 3)")
    void editingChildExcludesItself() {
        UUID self = UUID.randomUUID();
        givenParent("13", child(self, "8"), child(UUID.randomUUID(), "3"));

        assertThatCode(() -> validator.validateChild(parentId, self, new BigDecimal("10"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> validator.validateChild(parentId, self, new BigDecimal("11")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("còn tối đa 10 điểm");
    }

    @Test
    @DisplayName("Cha chưa có điểm: con không được gán điểm > 0")
    void parentWithoutPointsRejectsChildPoints() {
        when(workItemRepository.findByIdForUpdate(parentId)).thenReturn(Optional.of(parent(null)));

        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("1")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("chưa có điểm ước lượng");
    }

    @Test
    @DisplayName("Con không điểm hoặc 0 điểm: luôn hợp lệ, không cần khoá / truy vấn cha")
    void childWithoutPointsIsAlwaysValid() {
        assertThatCode(() -> validator.validateChild(parentId, null, null)).doesNotThrowAnyException();
        assertThatCode(() -> validator.validateChild(parentId, null, BigDecimal.ZERO)).doesNotThrowAnyException();
        assertThatCode(() -> validator.validateChild(null, null, new BigDecimal("5"))).doesNotThrowAnyException();
        verifyNoInteractions(workItemRepository);
    }

    @Test
    @DisplayName("Hạ điểm cha: không được nhỏ hơn tổng điểm các con")
    void parentCannotDropBelowChildTotal() {
        givenParent("13", child(UUID.randomUUID(), "8"), child(UUID.randomUUID(), "3"));

        assertThatCode(() -> validator.validateParent(parentId, new BigDecimal("11"))).doesNotThrowAnyException();
        assertThatCode(() -> validator.validateParent(parentId, new BigDecimal("13"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> validator.validateParent(parentId, new BigDecimal("8")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("tổng điểm các công việc con (11 điểm)");
    }

    @Test
    @DisplayName("Cha chưa có con nào: đặt điểm nào cũng được")
    void parentWithoutChildrenIsFree() {
        givenParent("13");

        assertThatCode(() -> validator.validateParent(parentId, new BigDecimal("1"))).doesNotThrowAnyException();
        assertThatCode(() -> validator.validateParent(parentId, null)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Điểm thập phân được cộng đúng, không lỗi làm tròn")
    void decimalPointsAreExact() {
        givenParent("13", child(UUID.randomUUID(), "2.50"), child(UUID.randomUUID(), "0.5"));

        assertThatCode(() -> validator.validateChild(parentId, null, new BigDecimal("10"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("10.01")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("còn tối đa 10 điểm");
    }

    @Test
    @DisplayName("Không tìm thấy cha: báo lỗi không tìm thấy, không im lặng cho qua")
    void missingParentFails() {
        when(workItemRepository.findByIdForUpdate(any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> validator.validateChild(parentId, null, new BigDecimal("3")))
                .isInstanceOf(com.datn.common.exception.ResourceNotFoundException.class);
    }
}
