import re

from app.routes.web.common.templates import templates


def test_tag_toolbar_renders_recent_tags_and_overflow_control():
    html = templates.env.get_template("components/entries/_tag_toolbar.html.jinja2").render(
        field={"suggested_tags": ["gym", "run"], "recent_tags": ["run"]},
    )

    recent = re.search(r"data-recent-tags='([^']*)'", html)

    assert recent is not None
    assert "run" in recent.group(1)
    assert "gym" not in recent.group(1)
    assert re.search(r"<button[^>]*data-tag-more[^>]*hidden", html)
    assert "m9 18 6-6-6-6" in html
    assert "snap-x" in html
