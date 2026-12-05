package com.datn.workservice.service;

import com.datn.workservice.entity.Board;
import com.datn.workservice.entity.BoardColumn;
import com.datn.workservice.entity.BoardColumnStatus;
import com.datn.workservice.entity.Status;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.repository.BoardColumnRepository;
import com.datn.workservice.repository.BoardColumnStatusRepository;
import com.datn.workservice.repository.BoardRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.service.board.BoardColumnSync;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BoardColumnSyncTest {

    @Mock private BoardRepository boardRepository;
    @Mock private BoardColumnRepository boardColumnRepository;
    @Mock private BoardColumnStatusRepository boardColumnStatusRepository;
    @Mock private StatusRepository statusRepository;
    @InjectMocks private BoardColumnSync sync;

    private final UUID projectId = UUID.randomUUID();
    private final UUID boardId = UUID.randomUUID();
    private Status todo;
    private Status done;
    private BoardColumn todoColumn;
    private BoardColumn doneColumn;

    @BeforeEach
    void setUp() {
        todo = status("Cần làm", StatusCategory.TODO);
        done = status("Hoàn thành", StatusCategory.DONE);
        todoColumn = column("CHUẨN BỊ", 0);
        doneColumn = column("HOÀN THÀNH", 1);
    }

    private void givenBoard(BoardColumnStatus... mappings) {
        when(boardRepository.findByProjectId(projectId))
                .thenReturn(List.of(Board.builder().id(boardId).projectId(projectId).build()));
        when(boardColumnRepository.findByBoardIdOrderByColumnOrderAsc(boardId))
                .thenReturn(List.of(todoColumn, doneColumn));
        when(boardColumnStatusRepository.findByColumnIdIn(any())).thenReturn(List.of(mappings));
    }

    @Test
    void newStatusGetsItsOwnColumnPlacedByCategory() {
        givenBoard(mapping(todoColumn, todo), mapping(doneColumn, done));
        when(statusRepository.findAllById(any())).thenReturn(List.of(todo, done));

        sync.assign(status("Đang làm", StatusCategory.IN_PROGRESS));

        assertThat(savedColumns()).extracting(BoardColumn::getName)
                .containsExactly("CHUẨN BỊ", "Đang làm", "HOÀN THÀNH");
        assertThat(savedColumns()).extracting(BoardColumn::getColumnOrder).containsExactly(0, 1, 2);
        verify(boardColumnStatusRepository).save(any());
    }

    @Test
    void mappedStatusIsNotAddedTwice() {
        givenBoard(mapping(todoColumn, todo));

        sync.assign(todo);

        verify(boardColumnRepository, never()).saveAll(any());
        verify(boardColumnStatusRepository, never()).save(any());
    }

    @Test
    void categoryChangeMovesOwnColumn() {
        givenBoard(mapping(todoColumn, todo), mapping(doneColumn, done));
        when(statusRepository.findAllById(any())).thenReturn(List.of(todo, done));
        todo.setCategory(StatusCategory.DONE);

        sync.reassign(todo);

        assertThat(savedColumns()).containsExactly(doneColumn, todoColumn);
        verify(boardColumnStatusRepository, never()).save(any());
    }

    @Test
    void renameFollowsOnlyColumnNamedAfterStatus() {
        todoColumn.setName("Cần làm");
        givenBoard(mapping(todoColumn, todo), mapping(doneColumn, done));

        todo.setName("Chờ làm");
        sync.rename(todo, "Cần làm");
        done.setName("Xong");
        sync.rename(done, "Đã xong"); // cột đã được đặt tên riêng

        assertThat(todoColumn.getName()).isEqualTo("Chờ làm");
        assertThat(doneColumn.getName()).isEqualTo("HOÀN THÀNH");
    }

    @Test
    void removingStatusDropsEmptyColumn() {
        when(boardColumnStatusRepository.findByStatusId(todo.getId())).thenReturn(List.of(mapping(todoColumn, todo)));
        when(boardColumnStatusRepository.findByColumnId(todoColumn.getId())).thenReturn(List.of());

        sync.remove(todo);

        verify(boardColumnStatusRepository).deleteByStatusId(todo.getId());
        verify(boardColumnRepository).deleteById(todoColumn.getId());
    }

    @SuppressWarnings("unchecked")
    private List<BoardColumn> savedColumns() {
        ArgumentCaptor<List<BoardColumn>> captor = ArgumentCaptor.forClass(List.class);
        verify(boardColumnRepository).saveAll(captor.capture());
        return captor.getValue();
    }

    private Status status(String name, StatusCategory category) {
        return Status.builder().id(UUID.randomUUID()).projectId(projectId).name(name).category(category).build();
    }

    private BoardColumn column(String name, int order) {
        return BoardColumn.builder().id(UUID.randomUUID()).boardId(boardId).name(name).columnOrder(order).build();
    }

    private static BoardColumnStatus mapping(BoardColumn column, Status status) {
        return BoardColumnStatus.builder().columnId(column.getId()).statusId(status.getId()).build();
    }
}
