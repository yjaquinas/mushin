"""Owner-scoped tag suggestions from saved entry notes."""

from __future__ import annotations

import sqlite3
from datetime import UTC, datetime

from app.services.entries.entries import parse_hashtags

_RECENT_LIMIT = 3
# Entries created through ``entries.create`` store an aware ISO timestamp, but
# rows inserted outside that path can fall back to SQLite's naive
# ``CURRENT_TIMESTAMP``. Normalize both so recency comparisons stay stable.
_UNKNOWN = datetime.min.replace(tzinfo=UTC)


def _as_utc(value: object) -> datetime:
    """Parse a stored timestamp, treating naive values as UTC."""
    if not value:
        return _UNKNOWN
    try:
        parsed = datetime.fromisoformat(str(value))
    except ValueError:
        return _UNKNOWN
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


def activity_tag_suggestions(
    conn: sqlite3.Connection,
    owner_id: int,
    activity_id: int,
) -> dict[str, list[str]]:
    """Return frequency-ranked and recently-used tags for one activity.

    ``tags`` ranks by entry count, then last-written time, then name.
    ``recent`` ranks by last-written time, then entry count, then name, and is
    capped so the entry form can lead with fresh tags without hiding the
    activity's most-used ones.
    """
    totals: dict[str, tuple[int, datetime]] = {}
    for row in conn.execute(
        """
        SELECT memo, created_at FROM entry
        WHERE owner_id = ? AND activity_id = ? AND hidden_at IS NULL
        """,
        (owner_id, activity_id),
    ):
        used_at = _as_utc(row["created_at"])
        for name in set(parse_hashtags(row["memo"] or "")):
            count, latest = totals.get(name, (0, _UNKNOWN))
            totals[name] = (count + 1, max(latest, used_at))

    tags = sorted(totals, key=lambda name: (-totals[name][0], -totals[name][1].timestamp(), name))
    recent = sorted(totals, key=lambda name: (-totals[name][1].timestamp(), -totals[name][0], name))
    return {"tags": tags, "recent": recent[:_RECENT_LIMIT]}
