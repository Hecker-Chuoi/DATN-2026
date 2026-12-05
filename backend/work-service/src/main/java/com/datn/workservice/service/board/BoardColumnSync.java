package com.datn.workservice.service.board;

import com.datn.workservice.entity.Board;
import com.datn.workservice.entity.BoardColumn;
import com.datn.workservice.entity.BoardColumnStatus;
import com.datn.workservice.entity.Status;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.repository.BoardColumnRepository;
import com.datn.workservice.repository.BoardColumnStatusRepository;
import com.datn.workservice.repository.BoardRepository;
import com.datn.workservice.repository.StatusRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Giữ cột của bảng khớp với danh sách trạng thái của dự án: mỗi trạng thái mới có một cột riêng,
 * đổi nhóm / đổi tên / xoá trạng thái thì cột đi theo.
 */
@Component
@RequiredArgsConstructor
public class BoardColumnSync {

    private final BoardRepository boardRepository;
    private final BoardColumnRepository boardColumnRepository;
    private final BoardColumnStatusRepository boardColumnStatusRepository;
    private final StatusRepository statusRepository;

    /** Tạo cột mang tên trạng thái trên mọi bảng của dự án (bỏ qua bảng đã có trạng thái này). */
    public void assign(Status status) {
        for (Board board : boardsOf(status)) {
            Layout layout = layout(board);
            if (layout.columnOf(status.getId()) == null) {
                BoardColumn column = BoardColumn.builder().boardId(board.getId()).name(status.getName()).build();
                insert(layout, column, status);
                map(column, status);
            }
        }
    }

    /** Sau khi đổi nhóm: chuyển cột sang đúng vị trí; trạng thái đang ở cột gộp thì tách ra cột riêng. */
    public void reassign(Status status) {
        for (Board board : boardsOf(status)) {
            Layout layout = layout(board);
            BoardColumn current = layout.columnOf(status.getId());
            if (current != null && layout.statusIds(current).size() == 1) {
                layout.columns().remove(current);
                insert(layout, current, status);
                continue;
            }
            if (current != null) {
                boardColumnStatusRepository.deleteById(
                        new BoardColumnStatus.BoardColumnStatusId(current.getId(), status.getId()));
            }
            BoardColumn column = BoardColumn.builder().boardId(board.getId()).name(status.getName()).build();
            insert(layout, column, status);
            map(column, status);
        }
    }

    /** Đổi tên cột theo trạng thái, chỉ khi cột chỉ chứa trạng thái đó và đang mang tên cũ của nó. */
    public void rename(Status status, String oldName) {
        if (status.getName().equals(oldName)) return;
        for (Board board : boardsOf(status)) {
            Layout layout = layout(board);
            BoardColumn column = layout.columnOf(status.getId());
            if (column != null && layout.statusIds(column).size() == 1 && column.getName().equalsIgnoreCase(oldName)) {
                column.setName(status.getName());
                boardColumnRepository.save(column);
            }
        }
    }

    /** Gỡ trạng thái khỏi các cột; cột không còn trạng thái nào thì xoá. */
    public void remove(Status status) {
        List<UUID> columnIds = boardColumnStatusRepository.findByStatusId(status.getId()).stream()
                .map(BoardColumnStatus::getColumnId).toList();
        boardColumnStatusRepository.deleteByStatusId(status.getId());
        for (UUID columnId : columnIds) {
            if (boardColumnStatusRepository.findByColumnId(columnId).isEmpty()) {
                boardColumnRepository.deleteById(columnId);
            }
        }
    }

    /** Chèn sau cột cuối cùng có nhóm không lớn hơn nhóm của trạng thái, rồi đánh lại thứ tự. */
    private void insert(Layout layout, BoardColumn column, Status status) {
        Map<UUID, StatusCategory> categories = new HashMap<>();
        statusRepository.findAllById(layout.statusIdsByColumn().values().stream().flatMap(List::stream).toList())
                .forEach(s -> categories.put(s.getId(), s.getCategory()));

        List<BoardColumn> columns = layout.columns();
        int position = 0;
        for (int i = 0; i < columns.size(); i++) {
            boolean notAfter = layout.statusIds(columns.get(i)).stream()
                    .map(categories::get).filter(Objects::nonNull)
                    .anyMatch(c -> c.ordinal() <= status.getCategory().ordinal());
            if (notAfter) position = i + 1;
        }
        columns.add(position, column);
        for (int i = 0; i < columns.size(); i++) {
            columns.get(i).setColumnOrder(i);
        }
        boardColumnRepository.saveAll(columns);
    }

    private void map(BoardColumn column, Status status) {
        boardColumnStatusRepository.save(BoardColumnStatus.builder()
                .columnId(column.getId()).statusId(status.getId()).build());
    }

    private List<Board> boardsOf(Status status) {
        // Trạng thái dùng chung cũ (không thuộc dự án nào) không tự thêm vào bảng
        return status.getProjectId() == null ? List.of() : boardRepository.findByProjectId(status.getProjectId());
    }

    private Layout layout(Board board) {
        List<BoardColumn> columns = new ArrayList<>(
                boardColumnRepository.findByBoardIdOrderByColumnOrderAsc(board.getId()));
        Map<UUID, List<UUID>> statusIds = new HashMap<>();
        if (!columns.isEmpty()) {
            boardColumnStatusRepository.findByColumnIdIn(columns.stream().map(BoardColumn::getId).toList())
                    .forEach(m -> statusIds.computeIfAbsent(m.getColumnId(), k -> new ArrayList<>()).add(m.getStatusId()));
        }
        return new Layout(columns, statusIds);
    }

    private record Layout(List<BoardColumn> columns, Map<UUID, List<UUID>> statusIdsByColumn) {
        List<UUID> statusIds(BoardColumn column) {
            return statusIdsByColumn.getOrDefault(column.getId(), List.of());
        }

        BoardColumn columnOf(UUID statusId) {
            return columns.stream().filter(c -> statusIds(c).contains(statusId)).findFirst().orElse(null);
        }
    }
}
