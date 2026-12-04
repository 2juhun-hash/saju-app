/* export.js — 공유용 요약 문장, PDF 파일명, PDF 전용 레이아웃(A4). DOM 객체는 매개변수(doc)로만 받는다. */
(function (root) {
  'use strict';
  var App = root.SajuApp;
  if (!App) return;

  var MAX_SUMMARY = 300;

  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }

  /* 이름(선택): 제어·서식 문자(보이지 않는 글자) 빼고 앞뒤 공백 제거, 20자까지 */
  var MAX_NAME = 20;
  function cleanName(s) {
    return Array.from(String(s == null ? '' : s).replace(/(?<!\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]?)\u200d|(?!\u200d)[\p{Cc}\p{Cf}]/gu, '').trim()).slice(0, MAX_NAME).join('').trim();
  }
  /* 화면·PDF 제목. 이름이 없으면 빈 문자열 */
  function titleFor(name) { name = cleanName(name); return name ? name + ' 님의 사주' : ''; }

  /* saju-YYYYMMDD.pdf (양력 생년월일), 이름이 있으면 saju-이름-YYYYMMDD.pdf */
  function pdfFileName(solarDate, name) {
    var safe = cleanName(name).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').replace(/^\.+/, '');
    return 'saju-' + (safe ? safe + '-' : '') + solarDate.year + pad(solarDate.month) + pad(solarDate.day) + '.pdf';
  }

  /* 문자·이메일 본문용 요약. 이름은 적었을 때만 머리말에. 300자 이내(넘으면 연운세 문장을 줄이고, 그래도 넘으면 …로 자른다). */
  function summaryText(m) {
    var nm = cleanName(m.name);
    var head = nm ? '[' + nm + ' 님의 사주 풀이 요약]' : '[사주 풀이 요약]';
    var line1 = m.dateText + ' · ' + m.sexText + ' · ' + m.placeText;
    var line2 = '사주 ' + m.chartText;
    var line3 = '오행 ' + m.elementsText;
    var tail = '재미와 참고용이에요. 자세한 내용은 PDF로 확인해요.';
    var yearLine = m.year ? m.year + '년 키워드: ' + m.yearKeyword + (m.yearLine ? ' - ' + m.yearLine : '') : '';
    function join(y) { return [head, m.readingSource, m.readingLine, line1, line2, line3, y, tail].filter(Boolean).join('\n'); }
    // 글자 단위(Array.from)로 세고 잘라 이모지 반쪽이 남지 않게 한다(encodeURIComponent URIError 방지).
    var s = join(yearLine);
    if (Array.from(s).length > MAX_SUMMARY && m.year) s = join(m.year + '년 키워드: ' + m.yearKeyword);
    var chars = Array.from(s);
    if (chars.length > MAX_SUMMARY) s = chars.slice(0, MAX_SUMMARY - 1).join('') + '…';
    return s;
  }


  /* ---------- 11차 지침 보고서: 화면·PDF 공용 섹션 그리기 ----------
     body(parent, block, fallbackText): 풀이 칸 본문을 그리는 함수(화면은 AI 갱신 연결, PDF는 확정 문장) */
  function reportSectionNode(doc, sec, body, opts) {
    opts = opts || {};
    function el(tag, cls, text) {
      var e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined && text !== null) e.textContent = text;
      return e;
    }
    var node = el('section', 'rep-section' + (opts.cls ? ' ' + opts.cls : ''));
    node.id = (opts.idPrefix || 'rep-') + sec.id;
    var h = el('h2', 'rep-h2' + (opts.hCls ? ' ' + opts.hCls : ''));
    h.appendChild(el('span', 'rep-no', sec.no + '.'));
    h.appendChild(doc.createTextNode(' ' + sec.title));
    node.appendChild(h);
    node.appendChild(el('p', 'rep-lead', sec.lead));
    sec.blocks.forEach(function (b) {
      if (b.type === 'table') {
        var wrap = el('div', 'rep-table-wrap' + (opts.avoid ? ' ' + opts.avoid : ''));
        var t = el('table', 'rep-table');
        t.appendChild(el('caption', null, b.caption));
        var th = el('thead'), hr = el('tr');
        b.head.forEach(function (x) { var c = el('th', null, x); c.scope = 'col'; hr.appendChild(c); });
        th.appendChild(hr); t.appendChild(th);
        var tb = el('tbody');
        b.rows.forEach(function (r) {
          var tr = el('tr');
          r.forEach(function (x, i) { var c = el(i === 0 ? 'th' : 'td', null, x); if (i === 0) c.scope = 'row'; tr.appendChild(c); });
          tb.appendChild(tr);
        });
        t.appendChild(tb); wrap.appendChild(t); node.appendChild(wrap);
        if (b.note) node.appendChild(el('p', 'rep-note', b.note));
        return;
      }
      if (b.type === 'summary') {
        var box = el('div', 'rep-onepage' + (opts.avoid ? ' ' + opts.avoid : ''));
        box.appendChild(el('h3', 'rep-h3', '한 페이지 요약'));
        var dl = el('dl', 'rep-dl');
        [['나의 사주 한줄', b.definition], ['올해 키워드', b.keywords.join(' ')], ['베스트 달', b.best], ['주의 달', b.caution]].forEach(function (x) {
          dl.appendChild(el('dt', null, x[0])); dl.appendChild(el('dd', null, x[1]));
        });
        box.appendChild(dl);
        box.appendChild(el('h4', 'rep-h4', '올해 행동 전략'));
        var ol = el('ol', 'rep-actions');
        b.actions.forEach(function (x) { ol.appendChild(el('li', null, x)); });
        box.appendChild(ol);
        box.appendChild(el('p', 'rep-disclaimer', b.disclaimer));
        node.appendChild(box);
        return;
      }
      var item = el('div', (b.type === 'card' ? 'rep-card' : 'rep-text') + (opts.avoid ? ' ' + opts.avoid : ''));
      if (b.title) item.appendChild(el('h3', 'rep-h3', b.title));
      var p = el('p', 'rep-body');
      item.appendChild(p);
      body(p, b, b.sentences.join('\n'));
      if (b.type === 'card') {
        var q = el('blockquote', 'rep-sum');
        [['한줄 요약', b.summary], ['키워드', b.keywords.join(' ')], ['행동 포인트', b.action]].forEach(function (x) {
          var line = el('p');
          line.appendChild(el('strong', null, x[0] + ': '));
          line.appendChild(doc.createTextNode(x[1]));
          q.appendChild(line);
        });
        item.appendChild(q);
      }
      node.appendChild(item);
    });
    return node;
  }

  /* ---------- PDF 전용 DOM (라이트 테마 고정, 너비 794px = A4 96dpi) ---------- */
  function buildPdfNode(doc, m) {
    function el(tag, cls, text) {
      var e = doc.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined && text !== null) e.textContent = text;
      return e;
    }
    var root = el('div', 'pdf-doc');

    /* 표지 */
    var cover = el('section', 'pdf-cover');
    var title = titleFor(m.cover.name);
    cover.appendChild(el('p', 'pdf-kicker', '사주 풀이 정리본'));
    if (title) {
      cover.appendChild(el('h1', 'pdf-title', title));
      cover.appendChild(el('p', 'pdf-sub', m.cover.dateText + ' · ' + m.cover.sexText + ' · ' + m.cover.placeText));
    } else {
      cover.appendChild(el('h1', 'pdf-title', m.cover.dateText));
      cover.appendChild(el('p', 'pdf-sub', m.cover.sexText + ' · ' + m.cover.placeText));
    }
    var tbl = el('table', 'pdf-chart');
    var thead = el('thead'), hr = el('tr');
    m.chart.forEach(function (c) { hr.appendChild(el('th', null, c.name)); });
    thead.appendChild(hr); tbl.appendChild(thead);
    var tb = el('tbody');
    [['stemGod', 'god'], ['stem', 'glyph'], ['branch', 'glyph'], ['branchGod', 'god']].forEach(function (row) {
      var tr = el('tr');
      m.chart.forEach(function (c) {
        var td = el('td');
        if (row[1] === 'god') td.appendChild(el('span', 'pdf-god', c[row[0]]));
        else {
          var g = c[row[0]];
          td.appendChild(el('span', 'pdf-glyph el-' + g.key, g.ch));
          td.appendChild(el('span', 'pdf-reading', g.ko + ' · ' + g.el));
        }
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    tbl.appendChild(tb); cover.appendChild(tbl);
    var els = el('div', 'pdf-elements');
    m.elements.forEach(function (e) {
      var row = el('div', 'pdf-el-row');
      row.appendChild(el('span', 'pdf-el-name el-' + e.key, e.name));
      var bar = el('span', 'pdf-el-bar'), fill = el('span', 'pdf-el-fill bg-' + e.key);
      fill.style.width = e.pct + '%';
      bar.appendChild(fill); row.appendChild(bar);
      row.appendChild(el('span', 'pdf-el-val', e.count + '자'));
      els.appendChild(row);
    });
    cover.appendChild(els);
    cover.appendChild(el('p', 'pdf-note', m.disclaimer));
    root.appendChild(cover);

    function section(title, brk) {
      var s = el('section', 'pdf-section' + (brk ? ' pdf-break' : ''));
      s.appendChild(el('h2', 'pdf-h2', title));
      root.appendChild(s);
      return s;
    }
    function item(parent, titleNodes, text, detail, cls, source) {
      var d = el('div', 'pdf-item pdf-avoid' + (cls ? ' ' + cls : ''));
      if (titleNodes) { var t = el('div', 'pdf-item-title'); titleNodes.forEach(function (n) { t.appendChild(n); t.appendChild(doc.createTextNode(' ')); }); d.appendChild(t); }
      if (source) d.appendChild(el('p', 'pdf-reading-source', source));
      d.appendChild(el('p', 'pdf-text' + (source ? ' reading-copy' : ''), text));
      if (detail) d.appendChild(el('p', 'pdf-detail', detail));
      parent.appendChild(d);
    }

    /* 풀이: 11차 보고서가 있으면 지침 9개 섹션 순서(8번은 고른 운세)로 싣는다 */
    function pdfBody(parent, b, fallback) {
      var a = (m.answers && m.answers[b.readingId]) || null;
      if (a && a.source) parent.parentNode.insertBefore(el('p', 'pdf-reading-source', a.source), parent);
      parent.textContent = a && a.text ? a.text : fallback;
      if (a && a.text) parent.classList.add('reading-copy');
    }
    function reportSec(sec) {
      root.appendChild(reportSectionNode(doc, sec, pdfBody, { cls: 'pdf-section pdf-break', hCls: 'pdf-h2', avoid: 'pdf-avoid', idPrefix: 'pdf-rep-' }));
    }
    if (m.report) m.report.filter(function (sec) { return sec.no < 8; }).forEach(reportSec);
    else {
      var s1 = section('풀이', true);
      m.interp.forEach(function (l) { item(s1, l.title ? [el('strong', null, l.title)] : null, l.text, l.detail, '', l.source); });
    }

    if (m.extra && m.extra.length) {
      var sx = section(m.report ? '8. 특정 질문 답변(고른 운세)' : '더 보고 싶은 운세', true);
      m.extra.forEach(function (reading) {
        sx.appendChild(el('h3', 'pdf-ai-h', reading.title));
        reading.groups.forEach(function (group, i) {
          item(sx, group.title ? [el('strong', null, group.title)] : null, group.sentences.join(' '), '', '', i === 0 ? reading.source : '');
        });
      });
      sx.appendChild(el('p', 'pdf-note', m.extraNote));
    }

    /* AI 풀이 (있을 때만) */
    if (m.ai && m.ai.length) {
      var sa = section(m.aiTitle || 'AI 풀이', true);   // 실린 답의 AI 이름(app.js에서 정함)
      var ul = null;
      m.ai.forEach(function (b) {
        if (b.type === 'h') { ul = null; sa.appendChild(el('h3', 'pdf-ai-h', b.text)); return; }
        if (b.type === 'li') {
          if (!ul) { ul = el('ul', 'pdf-text'); sa.appendChild(ul); }
          ul.appendChild(el('li', null, b.text)); return;
        }
        ul = null; sa.appendChild(el('p', 'pdf-text', b.text));
      });
    }

    if (m.report) {
      m.report.filter(function (sec) { return sec.no >= 8; }).forEach(reportSec);
      return root;
    }
    /* 대운 */
    var s2 = section('10년마다 바뀌는 흐름 (대운)', true);
    s2.appendChild(el('p', 'pdf-meta', m.daewoon.meta));
    var dt = el('table', 'pdf-dw'), dh = el('tr'), dg = el('tr');
    m.daewoon.items.forEach(function (it) {
      dh.appendChild(el('td', 'pdf-dw-age', it.age));
      var td = el('td');
      td.appendChild(el('span', 'el-' + it.stemKey, it.stem)); td.appendChild(el('span', 'el-' + it.branchKey, it.branch));
      dg.appendChild(td);
    });
    var dtb = el('tbody'); dtb.appendChild(dh); dtb.appendChild(dg); dt.appendChild(dtb); s2.appendChild(dt);
    m.daewoon.lines.forEach(function (l) { item(s2, [el('strong', null, l.title)], l.text, l.detail, '', l.source); });

    /* 운세 */
    m.fortunes.forEach(function (f, i) {
      var s = section(f.year + '년 운세', true);
      var yt = [el('strong', null, f.year + '년 한 해 운세(세운)'), el('span', 'fz-ganji', f.ganji), el('span', 'fz-badge el-' + f.elKey, f.elName), el('span', 'fz-keyword', f.keyword)];
      item(s, yt, f.sentences.join(' '), '', 'pdf-year', f.source);
      f.months.forEach(function (mo) {
        item(s, [el('strong', null, mo.month), el('span', 'pdf-term', mo.term), el('span', 'fz-ganji', mo.ganji), el('span', 'fz-keyword', mo.keyword)], mo.sentences.join(' '), '', 'pdf-month', mo.source);
      });
    });
    var end = el('section', 'pdf-section');
    end.appendChild(el('p', 'pdf-note', m.disclaimer));
    root.appendChild(end);
    return root;
  }

  App.exporter = Object.freeze({ pdfFileName: pdfFileName, cleanName: cleanName, titleFor: titleFor, MAX_NAME: MAX_NAME, summaryText: summaryText, buildPdfNode: buildPdfNode, MAX_SUMMARY: MAX_SUMMARY, reportSectionNode: reportSectionNode });
})(globalThis);
