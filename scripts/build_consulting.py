"""Generate service pages from the shared services shell. Run from the repository root."""
import argparse
from html import escape as h
import json
from pathlib import Path
import re
from urllib.parse import quote
from specialisms import SERVICES

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://aderovick.github.io/"
PACKAGES = {p['id']: p for p in json.loads((ROOT/'data/services.json').read_text(encoding='utf8'))}


def name(item):
    return item["name"] + " " + item["accent"]


def links(slugs, prefix="../"):
    return "".join(f'<a href="{prefix}{slug}/">{h(name(SERVICES[slug]))} <span aria-hidden="true">↗</span></a>' for slug in slugs)


def render(slug, s, source):
    url = BASE + slug + "/"
    title = s['title'] + " | Evenfield Analytics"
    description = s['description']
    pkg = PACKAGES.get(s.get("package"))
    service = pkg["name"] if pkg else s["brief"]
    price = (f'From US${pkg["baseUsd"]} · Delivery from {pkg["deliveryDays"]} days' if pkg else 'Custom quote · Scope agreed in advance')
    cta = pkg["cta"] if pkg else 'Discuss this project'
    contact = "../contact/?service=" + quote(service)
    guide = s.get("guide")
    further = f'<a class="text-link" href="../guides/{guide[0]}/">{h(guide[1])} →</a>' if guide else ''
    demo, example = s["demo"]
    action = '<a class="btn outline" href="../survey-data-check/">Check your data free</a>' if slug == 'survey-data-audit' else '<a class="text-link" href="#example">See an example ↓</a>'
    minimum, maximum, step, value = s['limits']
    steps = '\n'.join(f'<li><h3>{h(label)}</h3><p>{h(text)}</p></li>' for label, text in s["steps"])
    head = source.split('  <script type="application/ld+json">', 1)[0]
    head = re.sub(r'<title>.*?</title>', '<title>' + h(title) + '</title>', head)
    head = re.sub(r'((?:name|property)="(?:(?:twitter|og):)?(title|description)" content=")[^"]*"', lambda m: m[1] + h(title if m[2]=='title' else description) + '"', head)
    head = head.replace(BASE+'services/', url)
    header = '<noscript>' + source.split('<noscript>')[1].split('<main id="main">')[0]
    header = header.replace('href="./" aria-current="page">Services', 'href="../services/" aria-current="location">Services')
    footer = source.split('</main>')[1].replace('</body>', '<script type="module" src="../assets/js/scenarios.js"></script>\n</body>')
    service_data = {
        '@type':'Service', '@id':url+'#service', 'url':url, 'name':name(s),
        'description':description, 'areaServed':'Worldwide', 'serviceType':service,
        'provider':{'@type':'Organization','@id':BASE+'#service','name':'Evenfield Analytics','url':BASE,
                    'founder':{'@type':'Person','@id':BASE+'portfolio/#victor','name':'Victor Odhiambo Adero','url':BASE+'portfolio/'}}
    }
    if pkg:
        service_data['offers'] = {'@type':'Offer','url':BASE+'services/#'+pkg['id'],
            'priceSpecification':{'@type':'PriceSpecification','minPrice':pkg['baseUsd'],'priceCurrency':'USD'}}
    trail = [('Home',BASE), ('Services',BASE+'services/'), (name(s),url)]
    graph = {'@context':'https://schema.org', '@graph':[service_data,
        {'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i,'name':label,'item':link} for i,(label,link) in enumerate(trail,1)]}]}
    return head + f'''  <script type="application/ld+json">{json.dumps(graph,ensure_ascii=False)}</script>
{header}<main id="main">
<!-- Generated from scripts/specialisms.py by scripts/build_consulting.py -->
<section class="page-hero specialist">
  <div class="wrap hero-grid">
    <div>
      <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> / <a href="../services/">Services</a></nav>
      <h1>{h(s["name"])} <em>{h(s["accent"])}</em></h1>
      <p class="lead-copy">{h(s["intro"])}</p>
      <div class="launch"><a class="btn solid" href="{contact}">{h(cta)} ↗</a>{action}</div>
      <p class="launch-note">{price}</p>
    </div>
    <aside class="scenario" data-scenario="{slug}" aria-labelledby="question">
      <p class="eyeline">Illustrative calculation</p>
      <h2 id="question">{h(s["question"])}</h2>
      <div class="scenario-answer"><output for="amount" id="answer">{h(s["result"])}</output></div>
      <p class="scenario-note">{h(s["note"])}</p>
      <div class="scenario-row"><label for="amount">{h(s["variable"])}</label><b id="reading">{value}{s.get("suffix","")}</b></div>
      <input type="range" id="amount" min="{minimum}" max="{maximum}" step="{step}" value="{value}" data-unit="{s.get("suffix","")}" disabled>
    </aside>
  </div>
</section>
<section class="wrap band scope-example" id="example">
  <div>
    <p class="eyeline">Worked example</p>
    <h2>{h(s["case"])}</h2>
    <p>{h(s["example"])}</p>
    <div class="example-links">
      <a class="text-link" href="../{demo}/">{h(example)} →</a>
      <a class="text-link" href="../{demo}/paper.html">Read the research paper →</a>{further}
    </div>
  </div>
  <div><h2>What you’ll receive</h2><ol class="scope-steps">{steps}</ol></div>
</section>
<section class="tint">
  <div class="wrap band scope-example">
    <div>
      <h2>Request a quote</h2>
      <p>{h(s["send"])} Leave out personal records and confidential files.</p>
      <div class="launch"><a class="btn solid" href="{contact}">Start a brief ↗</a><a class="text-link" href="../services/#packages">Compare packages →</a></div>
    </div>
    <div>
      <p>Work remotely with <a class="text-link" href="../portfolio/">Victor Odhiambo Adero</a>. Agree on the scope, timing and handover format before work begins.</p>
      <div class="specialty-links">{links(s["more"])}</div>
    </div>
  </div>
</section>
</main>''' + footer


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true')
    check = p.parse_args().check
    shell = (ROOT/'services/index.html').read_text(encoding='utf8')
    for slug, item in SERVICES.items():
        page = ROOT / slug / 'index.html'
        html = render(slug,item,shell)
        if check:
            if page.read_text(encoding='utf8') != html:
                raise SystemExit(f'Stale {slug}. Run python scripts/build_consulting.py')
        else:
            page.parent.mkdir(exist_ok=True)
            page.write_text(html,encoding='utf8',newline='\n')
    print('Verified' if check else 'Generated',len(SERVICES),'consulting pages.')


if __name__ == '__main__':
    main()
