package com.datn.workservice.notification;

import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class MentionParserTest {

    private static final String AN = "14f45571-7ec4-4270-ab92-47d84cb3e774";
    private static final String BINH = "bda4676c-a23b-41fe-933e-421ec4cdad33";

    @Test
    void extractsMentionedIdsInOrderWithoutDuplicates() {
        String body = "@[An](" + AN + ") xem giúp, cc @[Bình Trần](" + BINH + ") và @[An](" + AN + ")";
        assertThat(MentionParser.mentionedUserIds(body)).containsExactly(UUID.fromString(AN), UUID.fromString(BINH));
    }

    @Test
    void ignoresMalformedMarkupAndPlainAtSigns() {
        assertThat(MentionParser.mentionedUserIds("email a@b.vn, @An, @[An](123), @[](" + AN + ")")).isEmpty();
        assertThat(MentionParser.mentionedUserIds(null)).isEmpty();
    }

    @Test
    void plainTextShowsDisplayNames() {
        assertThat(MentionParser.plainText("@[An](" + AN + ") ưu tiên khung 7h–9h"))
                .isEqualTo("@An ưu tiên khung 7h–9h");
        assertThat(MentionParser.plainText("giá $5 @[A$B](" + AN + ")")).isEqualTo("giá $5 @A$B");
    }

    private static final String ITEM = "0e3d1a52-6a52-4f0e-9c1d-2b7f6f3b1a10";

    @Test
    void extractsItemRefsAndShowsCodeInPlainText() {
        String body = "xem #[MOC-2](" + ITEM + ") nhé, cả #[MOC-2](" + ITEM + ") và #MOC-3";
        assertThat(MentionParser.itemRefIds(body)).containsExactly(UUID.fromString(ITEM));
        assertThat(MentionParser.plainText("làm #[MOC-2](" + ITEM + ") trước")).isEqualTo("làm #MOC-2 trước");
        assertThat(MentionParser.itemRefIds("#MOC-2, #[](" + ITEM + "), #[MOC-2](123)")).isEmpty();
    }

    @Test
    void keepOnlyDowngradesTagsThatAreNotAllowed() {
        String body = "@[An](" + AN + ") và @[Bình](" + BINH + ") xem #[MOC-2](" + ITEM + ")";
        // Chỉ An là thành viên, công việc không thuộc dự án: Bình và MOC-2 hạ thành chữ thường
        assertThat(MentionParser.keepOnly(body, Set.of(UUID.fromString(AN)), Set.of()))
                .isEqualTo("@[An](" + AN + ") và @Bình xem #MOC-2");
        assertThat(MentionParser.keepOnly(body, Set.of(UUID.fromString(AN), UUID.fromString(BINH)), Set.of(UUID.fromString(ITEM))))
                .isEqualTo(body);
        assertThat(MentionParser.keepOnly(null, Set.of(), Set.of())).isEmpty();
    }
}
