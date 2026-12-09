import sqlite3

from app.services.entries.tag_suggestions import activity_tag_suggestions


def _conn() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute(
        "CREATE TABLE entry (owner_id, activity_id, memo, occurred_at, created_at, hidden_at)"
    )
    return conn


def test_suggestions_rank_distinct_mentions_and_isolate_owners():
    conn = _conn()
    conn.executemany(
        "INSERT INTO entry VALUES (?, ?, ?, ?, ?, NULL)",
        [
            (1, 2, "#easy #easy #아침", "2026-01-01", "2026-01-01T09:00:00+00:00"),
            (1, 2, "#easy #recent", "2026-01-02", "2026-01-02T09:00:00+00:00"),
            (2, 2, "#other", "2026-01-03", "2026-01-03T09:00:00+00:00"),
            (1, 3, "#unrelated", "2026-01-03", "2026-01-03T09:00:00+00:00"),
        ],
    )

    result = activity_tag_suggestions(conn, 1, 2)

    assert result["tags"] == ["easy", "recent", "아침"]
    # ``easy`` and ``recent`` share a last-written time; the higher count wins.
    assert result["recent"] == ["easy", "recent", "아침"]
    assert activity_tag_suggestions(conn, 1, 99) == {"tags": [], "recent": []}

    conn.execute("DELETE FROM entry WHERE memo LIKE '%recent%'")

    assert activity_tag_suggestions(conn, 1, 2)["tags"] == ["easy", "아침"]


def test_recent_keeps_only_the_three_latest_tags():
    conn = _conn()
    conn.executemany(
        "INSERT INTO entry VALUES (1, 2, ?, '2026-01-01', ?, NULL)",
        [
            ("#one", "2026-01-01T09:00:00+00:00"),
            ("#two", "2026-01-02T09:00:00+00:00"),
            ("#three", "2026-01-03T09:00:00+00:00"),
            ("#four", "2026-01-04T09:00:00+00:00"),
        ],
    )

    assert activity_tag_suggestions(conn, 1, 2)["recent"] == ["four", "three", "two"]


def test_recent_prefers_created_at_over_occurred_at():
    conn = _conn()
    conn.executemany(
        "INSERT INTO entry VALUES (1, 2, ?, ?, ?, NULL)",
        [
            ("#old", "2020-01-01", "2026-05-01T09:00:00+00:00"),
            ("#new", "2026-05-02", "2026-01-01T09:00:00+00:00"),
        ],
    )

    assert activity_tag_suggestions(conn, 1, 2)["recent"][0] == "old"


def test_mixed_timestamp_formats_order_by_instant():
    conn = _conn()
    conn.executemany(
        "INSERT INTO entry VALUES (1, 2, ?, '2026-01-01', ?, NULL)",
        [
            ("#late", "2026-01-02 11:00:00"),
            ("#early", "2026-01-02T10:00:00+00:00"),
        ],
    )

    assert activity_tag_suggestions(conn, 1, 2)["recent"] == ["late", "early"]


def test_hidden_entries_are_excluded():
    conn = _conn()
    conn.executemany(
        "INSERT INTO entry VALUES (1, 2, ?, '2026-01-01', '2026-01-01T09:00:00+00:00', ?)",
        [
            ("#visible", None),
            ("#hidden", "2026-01-02T09:00:00+00:00"),
        ],
    )

    result = activity_tag_suggestions(conn, 1, 2)

    assert result["tags"] == ["visible"]
    assert result["recent"] == ["visible"]
