// A résumé is a small set of XML files and an optional JPEG. Store them directly in a ZIP so
// export stays offline and does not depend on a document conversion service.
const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const rels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';

function asDocx(parts) {
  const encoder = new TextEncoder();
  const entries = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const [path, source] of Object.entries(parts)) {
    const name = encoder.encode(path);
    const content = typeof source === 'string' ? encoder.encode(xml + source) : source;
    let crc = 0xffffffff;
    for (const byte of content) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // Fixed DOS date, 1 Jan 1980. No personal metadata.
    local.setUint32(14, ~crc, true);
    local.setUint32(18, content.length, true);
    local.setUint32(22, content.length, true);
    local.setUint16(26, name.length, true);
    entries.push(local, name, content);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer).set(new Uint8Array(local.buffer, 4), 6);
    central.setUint32(42, offset, true);
    directory.push(central, name);
    offset += local.byteLength + name.length + content.length;
    directorySize += central.byteLength + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length / 2, true);
  end.setUint16(10, directory.length / 2, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...entries, ...directory, end], { type: mime });
}

const clean = value => typeof value === 'string'
  ? value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/gu, '').trim()
  : '';
const escapeText = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const join = (fields, separator = ' | ') => fields.map(clean).filter(Boolean).join(separator);
const paragraph = (style, text, options = '') => text
  ? '<w:p><w:pPr><w:pStyle w:val="' + style + '"/>' + options +
    '</w:pPr><w:r><w:t xml:space="preserve">' + escapeText(text.replace(/\s+/gu, ' ')) +
    '</w:t></w:r></w:p>'
  : '';

function paragraphs(value) {
  return clean(value).split(/[\r\n\u2028\u2029]+/).map(line => {
    const text = line.trim();
    const bullet = text.match(/^(?:[•●▪◦‣]\s*|[-*–—]\s+)(.+)$/u);
    return bullet
      ? paragraph('Normal', bullet[1], '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')
      : paragraph('Normal', text);
  }).join('');
}

function records(items, first, second) {
  if (!Array.isArray(items)) return '';
  return items.map(item => {
    if (!item) return '';
    const label = join([item[first], item[second]], ' — ');
    const dates = join([item.start, item.end], ' – ');
    const meta = join([dates, item.location]);
    const body = paragraphs(item.description);
    return paragraph('Heading2', label, meta || body ? '<w:keepNext/>' : '') +
      paragraph('Details', meta, body ? '<w:keepNext/>' : '') + body;
  }).join('');
}
const section = (name, content) => content ? paragraph('Heading1', name, '<w:keepNext/>') + content : '';

function customSections(items) {
  if (!Array.isArray(items)) return '';
  return items.map(item => section(clean(item?.heading), paragraphs(item?.description))).join('');
}

function styles(template, color, options) {
  const classic = template === 'classic';
  const scholar = template === 'scholar';
  const graduate = template === 'graduate';
  const executive = template === 'executive';
  const compact = template === 'compact';
  const studio = template === 'studio';
  const technical = template === 'technical';
  const face = options?.font === 'sans' ? 'Arial' : options?.font === 'serif' ? 'Georgia'
    : options?.font === 'mono' ? 'Consolas' : '';
  // Word's automatic line spacing is measured in 240ths of a line.
  const line = compact ? 240 : 264;
  const bodyLine = options?.spacing === 'tight' ? 240 : options?.spacing === 'relaxed' ? 384 : line;
  const sans = 'Calibri', serif = 'Times New Roman';
  const body = classic || scholar ? serif : sans;
  const display = template === 'editorial' || executive ? 'Georgia' : body;
  const heading = technical ? 'Consolas' : display;
  const ink = classic ? '000000' : '192D2B';
  const detail = classic ? '000000' : '435452';
  const highlight = classic || executive ? '000000' : color;
  const center = classic || graduate || studio ? '<w:jc w:val="center"/>' : '';
  // Paragraph borders and fills span the text column without a table or text box.
  const titleArt = executive
    ? '<w:pBdr><w:top w:val="double" w:sz="8" w:space="8" w:color="' + color + '"/></w:pBdr>'
    : studio ? '<w:shd w:val="clear" w:fill="' + color + '"/>' : '';
  const rule = scholar
    ? '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="2" w:color="' + color + '"/></w:pBdr>'
    : '';
  const caps = executive ? '<w:smallCaps/>' : '';
  function style(id, name, font, size, color, bold, before, after, { art = '', align = '', run = '' } = {}) {
    const normal = id === 'Normal';
    const family = face || font;
    return '<w:style w:type="paragraph" w:styleId="' + id + '"' + (normal ? ' w:default="1"' : '') +
      '><w:name w:val="' + name + '"/>' + (normal ? '' : '<w:basedOn w:val="Normal"/>') +
      '<w:next w:val="Normal"/><w:qFormat/><w:pPr>' + art + '<w:spacing w:before="' + before +
      '" w:after="' + after + '" w:line="' + (normal ? bodyLine : line) + '" w:lineRule="auto"/>' + align +
      '</w:pPr><w:rPr><w:rFonts w:ascii="' + family + '" w:hAnsi="' + family + '"/>' +
      (bold ? '<w:b/>' : '') + run + '<w:color w:val="' + color + '"/><w:sz w:val="' + size +
      '"/></w:rPr></w:style>';
  }
  return '<w:styles xmlns:w="' + word + '">' +
    style('Normal', 'Normal', body, compact ? 20 : 22, ink, false, 0, compact ? 20 : 60) +
    style('Title', 'Title', display, compact ? 38 : studio ? 54 : 48, studio ? 'FFFFFF' : '000000',
      true, studio ? 140 : 0, studio ? 140 : 40, { art: titleArt, align: center, run: caps }) +
    style('Subtitle', 'Subtitle', body, compact ? 22 : 26, highlight, true, studio ? 120 : 0, compact ? 35 : 70, { align: center }) +
    style('Contact', 'Contact', body, compact ? 19 : 20, detail, false, 0, compact ? 30 : 60, { align: center }) +
    style('Heading1', 'heading 1', heading, compact || technical ? 24 : 28, highlight, true,
      compact ? 100 : 180, compact ? 35 : scholar ? 125 : 60, { art: rule, align: '<w:outlineLvl w:val="0"/>', run: caps }) +
    style('Heading2', 'heading 2', executive ? display : body, compact ? 21 : 23, executive ? '000000' : ink, true,
      compact ? 40 : 70, compact ? 10 : 20, { align: '<w:outlineLvl w:val="1"/>' }) +
    style('Details', 'Details', body, compact ? 19 : 20, detail, false, 0, compact ? 20 : 55) + '</w:styles>';
}

const bullets = '<w:numbering xmlns:w="' + word + '"><w:abstractNum w:abstractNumId="0">' +
  '<w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/>' +
  '<w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>' +
  '<w:pPr><w:tabs><w:tab w:val="num" w:pos="300"/></w:tabs><w:ind w:left="300" w:hanging="300"/>' +
  '</w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';

function relationships(files) {
  return '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    Object.entries(files).map(([type, target], i) => '<Relationship Id="rId' + (i + 1) +
      '" Type="' + rels + type + '" Target="' + target + '"/>').join('') + '</Relationships>';
}

// The editor crops and re-encodes the selected photo before handing it to us.
// Do not fetch URLs or embed an image in any of the other templates.
function photoBytes(url) {
  const prefix = 'data:image/jpeg;base64,';
  if (typeof url !== 'string' || !url.startsWith(prefix) || url.length > 1_500_000) return null;
  try {
    const bytes = Uint8Array.from(atob(url.slice(prefix.length)), c => c.charCodeAt(0));
    return bytes.length > 32 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 &&
      bytes.at(-2) === 255 && bytes.at(-1) === 217 ? bytes : null;
  } catch { return null; }
}

function portraitHeader(text, color, hasPhoto) {
  if (!hasPhoto && !text) return '';
  const tint = color.match(/../g).map(c => Math.round(228 + parseInt(c, 16) * 27 / 255).toString(16)).join('');
  const drawing = '<w:p><w:pPr><w:spacing w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>' +
    '<wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="' + rels.slice(0, -1) + '">' +
    '<wp:extent cx="1000000" cy="1000000"/><wp:docPr id="1" name="Portrait" descr="Profile photo"/>' +
    '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
    '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:nvPicPr><pic:cNvPr id="0" name="Portrait.jpg"/><pic:cNvPicPr/></pic:nvPicPr>' +
    '<pic:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
    '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1000000" cy="1000000"/></a:xfrm>' +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>' +
    '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  const cell = (width, fill, content) =>
    '<w:tc><w:tcPr><w:tcW w:w="' + width + '" w:type="dxa"/><w:shd w:val="clear" w:fill="' +
    fill + '"/><w:vAlign w:val="center"/></w:tcPr>' + (content || '<w:p/>') + '</w:tc>';
  const textWidth = hasPhoto ? 7646 : 9746;
  return '<w:tbl><w:tblPr><w:tblW w:w="9746" w:type="dxa"/><w:tblLayout w:type="fixed"/>' +
    '<w:tblCellMar><w:top w:w="160" w:type="dxa"/><w:left w:w="190" w:type="dxa"/>' +
    '<w:bottom w:w="160" w:type="dxa"/><w:right w:w="190" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
    '<w:tblGrid>' + (hasPhoto ? '<w:gridCol w:w="2100"/>' : '') + '<w:gridCol w:w="' + textWidth +
    '"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>' + (hasPhoto ? cell(2100, color, drawing) : '') +
    cell(textWidth, tint, text) + '</w:tr></w:tbl>' +
    '<w:p><w:pPr><w:spacing w:after="0" w:line="40" w:lineRule="exact"/></w:pPr></w:p>';
}

/** Return a Word document Blob. Only résumé fields go into the document. */
export function makeDocx(data = {}, template = 'editorial', accent = '#104B42', options = {}) {
  const color = typeof accent === 'string' && /^#[0-9a-f]{6}$/i.test(accent) ? accent.slice(1) : '104B42';
  const photo = template === 'portrait' ? photoBytes(data.photo) : null;
  const experience = section('Experience', records(data.experience, 'role', 'company'));
  const education = section('Education', records(data.education, 'degree', 'school'));
  const skills = section('Skills', paragraphs(data.skills));
  const extras = customSections(data.extra);
  const sections = template === 'scholar' ? [education, experience, extras, skills]
    : template === 'graduate' ? [education, skills, experience, extras]
    : template === 'technical' ? [skills, experience, education, extras]
    : [experience, education, skills, extras];
  const vertical = template === 'compact' ? 720 : 1000;
  const horizontal = template === 'compact' ? 760 : 1080;
  const identity = paragraph('Title', clean(data.name), '<w:keepNext/>') +
    paragraph('Subtitle', clean(data.title), '<w:keepNext/>') +
    paragraph('Contact', join([data.email, data.phone, data.location, data.website]));
  const header = template === 'portrait' ? portraitHeader(identity, color, !!photo) : identity;
  const content = header + section('Professional summary', paragraphs(data.summary)) + sections.join('');
  const files = { styles: 'styles.xml', numbering: 'numbering.xml' };
  if (photo) files.image = 'media/portrait.jpg';
  return asDocx({
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      (photo ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : '') +
      '<Override PartName="/word/document.xml" ContentType="' + mime + '.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>',
    '_rels/.rels': relationships({ officeDocument: 'word/document.xml' }),
    'word/_rels/document.xml.rels': relationships(files),
    ...(photo ? { 'word/media/portrait.jpg': photo } : {}),
    'word/styles.xml': styles(template, color, options),
    'word/numbering.xml': bullets,
    'word/document.xml': '<w:document xmlns:w="' + word + '"><w:body>' + (content || '<w:p/>') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + vertical + '" w:right="' + horizontal +
      '" w:bottom="' + vertical + '" w:left="' + horizontal + '" w:header="480" w:footer="480" w:gutter="0"/>' +
      '</w:sectPr></w:body></w:document>'
  });
}
