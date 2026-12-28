#!/usr/bin/env python3
"""Pre-render the catalogue into the site's pages.

The pages render projects, services and posts with JavaScript from the JSON
files in data/.  Search engines index JavaScript-rendered content late and
unreliably, so this script writes the same cards as static HTML between
marker comments (app.js replaces them with the live, filterable version when
it runs) and adds the matching JSON-LD:

    index.html           service summaries, posts, project count
    services/index.html  service packages and their offers
    apps/index.html      project directory, project count and ItemList
    contact/index.html   local apps for site search

The sitemaps are owned by scripts/sitemaps.mjs (npm run sitemap).

The output is deterministic: running it twice on the same data produces the
same files, so the scheduled sync only commits when something real changed.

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

# These apps share this repository, so GitHub's repository list omits them.
# Embed the same records for the interactive catalog and the static HTML.
RESUME_BUILDER = {
    "title": "Résumé builder",
    "category": "Free career tool",
    "summary": "Start with a LinkedIn PDF or Facebook profile export. Write with an optional "
               "on-device AI assistant and save your résumé as a Word document or PDF.",
    "topics": ["AI résumé builder", "CV builder", "Writing assistant", "Job applications", "DOCX"],
    "status": "Live",
    "appUrl": "resume-builder/",
    "repoUrl": "https://github.com/AderoVick/AderoVick.github.io/tree/main/resume-builder",
    "inHub": True,
}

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

HUB_APPS = [RESUME_BUILDER, LIFTSCOPE]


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


def link(url: str, base: str) -> str:
    """Resolve a site-root-relative URL such as 'liftscope/' for a page in a folder."""
    if not url or re.match(r"^(?:[a-z][a-z\d+.-]*:|#|/)", url, re.I):
        return url
    return base + url


def project_card(p: dict[str, Any], base: str = "") -> str:
    buttons = []
    if p.get("websiteUrl"):
        buttons.append(f'<a class="btn btn-primary btn-sm" href="{esc(link(p["websiteUrl"], base))}" target="_blank" rel="noopener">Open website ↗</a>')
    if p.get("appUrl"):
        buttons.append(f'<a class="btn btn-secondary btn-sm" href="{esc(link(p["appUrl"], base))}" target="_blank" rel="noopener">Launch app ↗</a>')
    if p.get("paperUrl"):
        buttons.append(f'<a class="btn btn-primary btn-sm" href="{esc(link(p["paperUrl"], base))}" target="_blank" rel="noopener">Read paper ↗</a>')
    if p.get("repoUrl"):
        buttons.append(f'<a class="btn btn-ghost btn-sm" href="{esc(link(p["repoUrl"], base))}" target="_blank" rel="noopener">Source code</a>')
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


def days_label(days: int) -> str:
    return f'{days} {"day" if days == 1 else "days"}'


def service_card(s: dict[str, Any], base: str = "") -> str:
    """Match renderServices in app.js. The button opens the email brief with this package
    selected; without JavaScript it opens the contact page with the package chosen."""
    items = "".join(f"<li>{esc(d)}</li>" for d in s.get("deliverables", []))
    days = int(s["deliveryDays"])
    contact = f'{base}contact/?service={quote(s["name"])}'
    actions = f'<a class="btn solid" href="{esc(contact)}" data-brief="{esc(s["name"])}">{esc(s["cta"])}</a>'
    if s.get("tryUrl"):
        actions += f'<a class="text-link" href="{esc(link(s["tryUrl"], base))}">{esc(s["tryLabel"])}</a>'
    return "\n".join([
        f'        <article class="package" id="{esc(s["id"])}" data-service="{esc(s["name"])}">',
        f'          <p class="package-stage">{esc(s["stage"])}</p>',
        f'          <h3>{esc(s["name"])}</h3>',
        f'          <p>{esc(s["summary"])}</p>',
        f'          <ul class="package-list">{items}</ul>',
        '          <dl class="package-terms">'
        f'<div><dt>Starting from</dt><dd>${s["baseUsd"]:,.0f}</dd></div>'
        f'<div><dt>Delivery</dt><dd>From {days_label(days)}</dd></div></dl>',
        f'          <div class="package-actions">{actions}</div>',
        "        </article>",
    ])


def service_teaser(s: dict[str, Any]) -> str:
    """A compact card on the home page that opens the package on the services page."""
    return "\n".join([
        f'        <a class="teaser" href="services/#{esc(s["id"])}">',
        f'          <span class="package-stage">{esc(s["stage"])}</span>',
        f'          <strong>{esc(s["name"])}</strong>',
        f'          <span class="teaser-terms"><span>From <b>${s["baseUsd"]:,.0f}</b></span>'
        f'<span>From {days_label(int(s["deliveryDays"]))}</span>'
        '<svg class="arrow ne" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><use href="#arrow"/></svg></span>',
        "        </a>",
    ])


def services_ld(services: list[dict[str, Any]]) -> str:
    offers = [{
        "@type": "Offer",
        "url": f'{SITE}services/#{s["id"]}',
        "itemOffered": {"@type": "Service", "name": s["name"], "description": s["summary"],
                        "provider": {"@id": SITE + "#service"}},
        "priceSpecification": {"@type": "PriceSpecification", "minPrice": s["baseUsd"], "priceCurrency": "USD"},
    } for s in services]
    data = {
        "@context": "https://schema.org",
        "@type": "OfferCatalog",
        "@id": SITE + "services/#packages",
        "name": "Evenfield Analytics service packages",
        "itemListElement": offers,
    }
    body = json.dumps(data, indent=2, ensure_ascii=False).replace("</", "<\\/")
    return '  <script type="application/ld+json">\n' + body + "\n  </script>"


def post_card(p: dict[str, Any]) -> str:
    # A post about a study with an in-browser demo also links to the demo.
    demo = (f'<a class="btn btn-ghost btn-sm post-demo" href="{esc(p["demoUrl"])}">Try the demo →</a>'
            if p.get("demoUrl") else "")
    return "\n".join([
        '        <article class="post-card">',
        f'          <div><span class="category">{esc(p["category"])}</span> · <time datetime="{esc(p["date"])}">{format_date(p["date"])}</time></div>',
        f'          <h3>{esc(p["title"])}</h3>',
        f'          <p>{esc(p["excerpt"])}</p>',
        f'          <a class="btn btn-ghost btn-sm" href="{esc(p["url"])}">Read more →</a>{demo}',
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


def replace_block(text: str, name: str, content: str, page: str = "index.html") -> str:
    pattern = re.compile(
        rf"(<!-- prerender:{name}:start -->)(.*?)([ \t]*<!-- prerender:{name}:end -->)", re.S
    )
    if not pattern.search(text):
        raise SystemExit(f"{page} is missing the prerender:{name} markers")
    return pattern.sub(lambda m: m.group(1) + "\n" + content + "\n" + m.group(3), text, count=1)


def render_page(page: str, blocks: dict[str, str], count: int | None = None) -> bool:
    path = ROOT / page
    before = path.read_text(encoding="utf-8")
    text = before
    for name, content in blocks.items():
        text = replace_block(text, name, content, page)
    if count is not None:
        text = re.sub(r"<(strong|b) data-project-count>[^<]*</\1>",
                      lambda m: f"<{m[1]} data-project-count>{count}</{m[1]}>", text)
    if text != before:
        path.write_text(text, encoding="utf-8", newline="\n")
        return True
    return False


def main() -> int:
    projects, services, posts = load("projects.json"), load("services.json"), load("posts.json")
    projects = [*HUB_APPS, *projects]
    apps = json.dumps(HUB_APPS, ensure_ascii=False, indent=2).replace("<", "\\u003c")
    hub = {"hub-apps": f'<script id="hubApps" type="application/json">\n{apps}\n</script>'}
    pages = {
        "index.html": ({**hub,
                        "services-teaser": "\n".join(service_teaser(s) for s in services),
                        "posts": "\n".join(post_card(p) for p in posts)}, len(projects)),
        "services/index.html": ({**hub,
                                 "services": "\n".join(service_card(s, "../") for s in services),
                                 "services-ld": services_ld(services)}, None),
        "apps/index.html": ({**hub,
                             "projects": "\n".join(project_card(p, "../") for p in projects),
                             "projects-ld": projects_ld(projects)}, len(projects)),
        "contact/index.html": (hub, None),
    }
    for page, (blocks, count) in pages.items():
        changed = render_page(page, blocks, count)
        print(f"{page} {'updated' if changed else 'unchanged'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
