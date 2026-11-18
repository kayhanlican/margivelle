"""Checks on the static frontend files that pytest can catch cheaply.

A stylesheet with a missing brace (for example inside @keyframes) makes the
browser silently ignore every rule after it; that once hid all dialog and
button styles.  These tests parse the CSS just enough to catch that.
"""

import pathlib
import re

import pytest

STATIC = (
    pathlib.Path(__file__).resolve().parent.parent / "substitute_handoff" / "static"
)
CSS_DIR = STATIC / "css"
KEYFRAME_SELECTOR = re.compile(
    r"^(from|to|\d+(\.\d+)?%)(\s*,\s*(from|to|\d+(\.\d+)?%))*$"
)


def top_level_rules(css):
    """Yield (at_rule, selector, body) for every rule, tracking nesting.

    at_rule is the enclosing @-rule (or None).  Raises AssertionError when
    braces do not balance.
    """
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.DOTALL)
    stack = []
    start = 0
    for match in re.finditer(r"[{}]", css):
        if match.group() == "{":
            prelude = css[start : match.start()].strip()
            stack.append(prelude)
            if not prelude.startswith("@"):
                enclosing = next(
                    (item for item in reversed(stack[:-1]) if item.startswith("@")),
                    None,
                )
                end = css.index("}", match.end())
                yield enclosing, prelude, css[match.end() : end]
        else:
            assert stack, "unexpected '}'"
            stack.pop()
        start = match.end()
    assert not stack, f"unclosed block: {stack[-1]!r}"


@pytest.mark.parametrize("path", sorted(CSS_DIR.glob("*.css")), ids=lambda p: p.name)
def test_stylesheet_structure(path):
    """Braces balance and @keyframes contain only keyframe selectors."""
    for at_rule, selector, _ in top_level_rules(path.read_text()):
        if at_rule and at_rule.startswith("@keyframes"):
            assert KEYFRAME_SELECTOR.match(selector), (
                f"{path.name}: rule {selector!r} is trapped inside {at_rule!r}"
            )


def test_every_stylesheet_is_imported():
    """style.css imports every stylesheet, and every import exists."""
    imports = re.findall(
        r'@import url\("\./([\w-]+\.css)"\)', (CSS_DIR / "style.css").read_text()
    )
    files = {path.name for path in CSS_DIR.glob("*.css")} - {"style.css"}
    assert set(imports) == files


def rules_for(selector):
    """Return the bodies of top-level rules for exactly this selector."""
    bodies = []
    for path in CSS_DIR.glob("*.css"):
        for at_rule, prelude, body in top_level_rules(path.read_text()):
            selectors = [item.strip() for item in prelude.split(",")]
            if at_rule is None and selector in selectors:
                bodies.append(body)
    return bodies


@pytest.mark.parametrize(
    ("selector", "declaration"),
    [
        (".classroom-modal-backdrop", "position: fixed"),
        (".classroom-modal", "background"),
        (".classroom-primary-button", "background"),
        (".classroom-secondary-button", "border"),
        (".classroom-danger-button", "color"),
        (".classroom-confirm-delete-button", "background"),
        (".classroom-editor-form input", "border"),
        (".dashboard-small-button", "border"),
    ],
)
def test_shared_component_styles_exist(selector, declaration):
    """Dialogs, buttons, and form fields have top-level styles."""
    assert any(declaration in body for body in rules_for(selector)), selector


def test_index_has_viewport_meta():
    """Without a viewport tag, phones render the desktop layout."""
    assert 'name="viewport"' in (STATIC / "index.html").read_text()
