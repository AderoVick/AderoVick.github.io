#!/usr/bin/env python3
"""Pre-render the catalogue into index.html.

The home page renders projects, services and posts with JavaScript from the
JSON files in data/.  Search engines index JavaScript-rendered content late
and unreliably, so this script writes the same cards as static HTML between
marker comments in index.html (app.js replaces them with the live,
filterable version when it runs) and adds an ItemList of the projects as
JSON-LD.  The sitemaps are owned by scripts/sitemaps.mjs (npm run sitemap).

The output is deterministic: running it twice on the same data produces the
same file, so the scheduled sync only commits when something real changed.

    python scripts/prerender.py
"""
from __future__ import annotations

import html
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
SITE = "https://aderovick.github.io/"
PERSON_ID = SITE + "portfolio/#victor"

# Mirror of the `liftScope` object in assets/js/app.js: an app that lives in
# the hub itself, outside the generated repository catalogue.  app.js puts it
# first in the project list.  Keep the two in step.
LIFTSCOPE = {
    "title": "LiftScope",
    "category": "Marketing analytics",
    "summary": "Estimate incremental orders with a synthetic control. Try simulated data or import a CSV, "
               "compare placebo results and download a report.",
    "topics": ["Marketing analytics", "Synthetic control", "JavaScript"],
    "status": "Live",
    "appUrl": "liftscope/",
    "repoUrl": "https://github.com/AderoVick/AderoVick.github.io/tree/main/liftscope",
    "inHub": True,
}


def site_config() -> dict[str, Any]:
    """Read the two settings app.js uses for service buttons from config.js."""
    text = (ROOT / "assets" / "js" / "config.js").read_text(encoding="utf-8")
    demo = re.search(r"demoMode:\s*(true|false)", text)
    email = re.search(r"email:\s*['\"]([^'\"]+)['\"]", text)
    return {"demoMode": bool(demo and demo.group(1) == "true"), "email": email.group(1) if email else ""}


def encode_uri_component(value: str) -> str:
    """Python equivalent of JavaScript encodeURIComponent."""
    return quote(value, safe="-_.!~*'()")


def esc(value: Any) -> str:
    return html.escape(str(value or ""), quote=True)


def load(name: str) -> Any:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def parse_date(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def format_date(value: str | None) -> str:
    """Match app.js formatDate: 'Jul 20, 2026'."""
    d = parse_date(value)
    return f"{d:%b} {d.day}, {d.year}" if d else "Recently updated"


def initials(text: str) -> str:
    return "".join(word[0] for word in text.split()[:2]).upper()


def project_card(p: dict[str, Any]) -> str:
    buttons = []
    if p.get("websiteUrl"):
        buttons.append(f'<a class="btn btn-primary btn-sm" href="{esc(p["websiteUrl"])}" target="_blank" rel="noopener">Open website ↗</a>')
    if p.get("appUrl"):
        buttons.append(f'<a class="btn btn-secondary btn-sm" href="{esc(p["appUrl"])}" target="_blank" rel="noopener">Launch app ↗</a>')
    if p.get("repoUrl"):
        buttons.append(f'<a class="btn btn-ghost btn-sm" href="{esc(p["repoUrl"])}" target="_blank" rel="noopener">Source code</a>')
    live = " live" if p.get("appUrl") or p.get("websiteUrl") else ""
    tags = [t for t in (p.get("topics") or [p.get("language"), p.get("category")]) if t][:5]
    stars = f' · {int(p["stars"])} stars' if isinstance(p.get("stars"), int) else ""
    return "\n".join([
        '        <article class="project-card">',
        '          <div class="project-top">',
        f'            <span class="project-icon">{esc(initials(p["title"]))}</span>',
        f'            <span class="status-pill{live}">{esc(p.get("status") or "Source available")}</span>',
        "          </div>",
        f'          <h3>{esc(p["title"])}</h3>',
        f'          <p>{esc(p.get("summary") or "Open-source project and technical documentation.")}</p>',
        '          <div class="tag-row">' + "".join(f'<span class="tag">{esc(t)}</span>' for t in tags) + "</div>",
        '          <div class="project-actions">' + "".join(buttons) + "</div>",
        f'          <div class="project-meta">{"Runs in your browser" if p.get("inHub") else "Updated " + format_date(p.get("updatedAt"))}{stars}</div>',
        "        </article>",
    ])


def service_card(s: dict[str, Any], config: dict[str, Any]) -> str:
    popular = " popular" if s.get("popular") else ""
    items = "".join(f"<li>{esc(d)}</li>" for d in s.get("deliverables", []))
    # Mirror app.js renderServices: in demo mode the button opens an email.
    if config["demoMode"]:
        href = f'mailto:{config["email"]}?subject={encode_uri_component(s["name"] + " inquiry")}'
        label = "Email Victor"
    else:
        href = f'order.html?service={encode_uri_component(s["id"])}'
        label = "Order service"
    return "\n".join([
        f'        <article class="service-card{popular}">',
        f'          <div class="service-icon">{esc("".join(w[0] for w in s["name"].split()[:2]))}</div>',
        f'          <span class="eyebrow" style="margin-top:1rem">{esc(s["category"])}</span>',
        f'          <h3>{esc(s["name"])}</h3>',
        f'          <p>{esc(s["summary"])}</p>',
        f'          <ul class="service-list">{items}</ul>',
        '          <div class="service-price">',
        f'            <span><small>Starting from</small><strong>${s["baseUsd"]:,.0f}</strong></span>',
        f'            <a class="btn btn-primary btn-sm" href="{esc(href)}">{label}</a>',
        "          </div>",
        "        </article>",
    ])


def post_card(p: dict[str, Any]) -> str:
    return "\n".join([
        '        <article class="post-card">',
        f'          <div><span class="category">{esc(p["category"])}</span> · <time datetime="{esc(p["date"])}">{format_date(p["date"])}</time></div>',
        f'          <h3>{esc(p["title"])}</h3>',
        f'          <p>{esc(p["excerpt"])}</p>',
        f'          <a class="btn btn-ghost btn-sm" href="{esc(p["url"])}">Read more →</a>',
        "        </article>",
    ])


def projects_ld(projects: list[dict[str, Any]]) -> str:
    items = []
    for i, p in enumerate(projects, 1):
        url = p.get("websiteUrl") or p.get("appUrl") or p.get("repoUrl", "")
        item = {
            "@type": "SoftwareSourceCode",
            "name": p["title"],
            "description": p.get("summary", ""),
            "codeRepository": p.get("repoUrl", ""),
            "url": url if url.startswith("http") else SITE + url,
            "author": {"@id": PERSON_ID},
        }
        if p.get("language"):
            item["programmingLanguage"] = p["language"]
        if p.get("updatedAt"):
            item["dateModified"] = p["updatedAt"]
        items.append({"@type": "ListItem", "position": i, "item": item})
    data = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": "Projects and applications by Victor Odhiambo Adero",
        "itemListElement": items,
    }
    body = json.dumps(data, indent=2, ensure_ascii=False).replace("</", "<\\/")
    return '  <script type="application/ld+json">\n' + body + "\n  </script>"


def replace_block(text: str, name: str, content: str) -> str:
    pattern = re.compile(
        rf"(<!-- prerender:{name}:start -->)(.*?)([ \t]*<!-- prerender:{name}:end -->)", re.S
    )
    if not pattern.search(text):
        raise SystemExit(f"index.html is missing the prerender:{name} markers")
    return pattern.sub(lambda m: m.group(1) + "\n" + content + "\n" + m.group(3), text, count=1)


def render_index(projects, services, posts) -> bool:
    path = ROOT / "index.html"
    before = path.read_text(encoding="utf-8")
    text = before
    text = replace_block(text, "projects", "\n".join(project_card(p) for p in projects))
    config = site_config()
    text = replace_block(text, "services", "\n".join(service_card(s, config) for s in services))
    text = replace_block(text, "posts", "\n".join(post_card(p) for p in posts))
    text = replace_block(text, "projects-ld", projects_ld(projects))
    text = re.sub(r'(<strong id="projectCount">)[^<]*(</strong>)', rf"\g<1>{len(projects)}\g<2>", text)
    if text != before:
        path.write_text(text, encoding="utf-8", newline="\n")
        return True
    return False


def main() -> int:
    projects, services, posts = load("projects.json"), load("services.json"), load("posts.json")
    projects = [LIFTSCOPE, *projects]  # app.js: state.projects.unshift(liftScope)
    changed = render_index(projects, services, posts)
    print(f"index.html {'updated' if changed else 'unchanged'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
