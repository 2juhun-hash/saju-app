/* app.js — 입력 검증, 계산 연결, 결과 렌더링 (DOM 접근은 이 파일만) */
(function (root) {
  'use strict';
  var App = root.SajuApp;
  var doc = root.document;
  if (!App || !doc) return;
  var D = App.data, S = App.saju, I = App.interpret, E = App.exporter, AI = App.ai, RP = App.report, G = App.gloss;
  var $ = function (id) { return doc.getElementById(id); };

  var cal = null, calError = null;
  try {
    cal = App.calendar.createCalendar({
      KoreanLunarCalendar: root.KoreanLunarCalendar, LunarYear: root.LunarYear, Solar: root.Solar, Intl: root.Intl
    });
  } catch (e) { calError = e; }

  var state = { instantChoice: null, result: null, candidateIndex: 0, fortuneYear: null, fortuneTab: 0, name: '' };
  var partner = { instantChoice: null, result: null, candidateIndex: 0, name: '' };   // name: 화면·PDF 표시용(AI로 보내지 않음)
  var extra = { topics: [], readings: [], partner: null };
  var interpretation = [], fortunes = [], report = null, reportError = null, reading, readingNodes = new WeakMap();
  var PARTNER = 'partner-';
  var PILLAR_KEYS = ['year', 'month', 'day', 'hour'];
  var PILLAR_NAMES = { year: '해 기둥', month: '달 기둥', day: '날 기둥', hour: '시 기둥' };

  var MESSAGES = {
    INVALID_DATE: '존재하지 않는 날짜입니다. 연·월·일을 확인하세요.',
    OUT_OF_RANGE: '지원 범위(양력 1900~2049년) 밖의 날짜입니다.',
    LEAP_MONTH_INVALID: '그해에는 해당 윤달이 없습니다. 윤달 체크를 확인하세요.',
    INVALID_TIME: '시각 형식이 올바르지 않습니다 (00:00~23:59).',
    TIME_GAP: '서머타임 시작·표준시 변경 등으로 이 지역에 존재하지 않은 시각입니다. 출생 시각을 다시 확인하세요.',
    TIME_AMBIGUOUS: '서머타임 종료 등으로 같은 현지 시각이 두 번 있었습니다. 아래에서 출생 순간을 고르세요.',
    INVALID_ZONE: '알 수 없는 시간대 이름입니다. 예: America/New_York',
    INVALID_LONGITUDE: '경도를 −180~180 사이 숫자로 입력하세요 (동경 +, 서경 −).',
    INVALID_SEX: '성별을 선택하세요.',
    INVALID_PLACE: '출생지를 선택하세요.',
    DATE_SKIPPED: '해당 지역에서는 이 날짜가 달력에서 건너뛰어져 존재하지 않습니다.',
    TZ_DATA_UNAVAILABLE: '이 브라우저의 시간대 데이터가 한국 과거 표준시 이력을 지원하지 않습니다. 다른 최신 브라우저로 시도하세요.',
    DEPENDENCY_ERROR: '계산 라이브러리를 불러오지 못했습니다. vendor 폴더를 확인하세요.'
  };
  var FIELD_TARGET = { date: 'year', time: 'time', zone: 'zone', longitude: null, sex: null, place: null };

  /* ---------- 초기화 ---------- */
  function init() {
    // 15차: 결과 화면에 새로 그려지거나 바뀐 글(AI 답 포함)에 한자어 한글 풀이를 붙인다.
    // 이미 풀이한 글은 그대로라 다시 바꾸지 않으므로 되풀이되지 않는다.
    if (G && root.MutationObserver) {
      var glossing = false;
      new root.MutationObserver(function () {
        if (glossing) return;
        glossing = true;
        try { G.node($('result')); } finally { glossing = false; }
      }).observe($('result'), { childList: true, subtree: true, characterData: true });
    }
    var sel = $('city');
    D.KR_CITIES.forEach(function (c) {
      var o = doc.createElement('option');
      o.value = c.id;
      o.textContent = c.region + ' · ' + c.city + ' (' + c.lon.toFixed(2) + '°E)';
      sel.appendChild(o);
    });
    try {
      if (Intl.supportedValuesOf) {
        var dl = $('zone-list');
        Intl.supportedValuesOf('timeZone').forEach(function (z) {
          var o = doc.createElement('option'); o.value = z; dl.appendChild(o);
        });
      }
    } catch (e) { /* 목록 미지원 브라우저: 직접 입력 */ }

    var form = $('birth-form');
    form.addEventListener('submit', function (ev) { ev.preventDefault(); onCalculate(); });
    form.addEventListener('input', onInputChanged);
    form.addEventListener('change', onInputChanged);
    syncControls('');
    initExtra();
    if (calError) showFormError(MESSAGES.DEPENDENCY_ERROR);
    initShare();
    if (AI) initAi();
  }

  function radioValue(name) {
    var el = doc.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }

  function syncControls(prefix) {
    var lunar = radioValue(prefix + 'calendar') === 'lunar';
    $(prefix + 'leap-wrap').hidden = !lunar;
    if (!lunar) $(prefix + 'leap').checked = false;
    var unknown = $(prefix + 'time-unknown').checked;
    $(prefix + 'time').disabled = unknown; $(prefix + 'second').disabled = unknown;
    var foreign = radioValue(prefix + 'placeKind') === 'foreign';
    $(prefix + 'place-kr').hidden = foreign; $(prefix + 'place-foreign').hidden = !foreign;
    if (!prefix) $('eot').disabled = !$('lon-correction').checked;
  }

  function changesBirthInstant(target, prefix) {
    return ['year', 'month', 'day', 'time', 'second', 'zone', 'leap', 'time-unknown'].includes(target.id.slice(prefix.length)) ||
      target.name === prefix + 'calendar' || target.name === prefix + 'placeKind';
  }

  function clearAmbiguous(prefix, targetState) {
    targetState.instantChoice = null;
    $(prefix + 'ambiguous-box').hidden = true;
    $(prefix + 'ambiguous-options').textContent = '';
  }

  function onInputChanged(ev) {
    var t = ev && ev.target;
    if (t && (t.name === 'reading-mode' || t.name === 'reading-provider')) {
      // AI는 하나 이상 골라야 한다(마지막 하나는 끌 수 없음)
      if (t.name === 'reading-provider' && !readingProviders().length) { t.checked = true; return; }
      if (ev.type === 'change') syncReadingMode();
      return;
    }
    syncControls('');
    if (t && t.name === 'ambiguousChoice') return;
    if (t && t.id === 'name') {
      // 이름은 계산에 안 쓰므로 최신 결과면 제목만 바로 바꾼다. 결과가 낡았으면 다시 계산할 때 반영(PDF·공유도 계산 당시 이름).
      if (reading && reading.busy()) reading.reset();
      if (state.result && !$('result').classList.contains('is-stale')) { state.name = E.cleanName(t.value); renderName(); shareSlot.invalidate(); }
      return;
    }
    if (t && changesBirthInstant(t, '')) clearAmbiguous('', state);
    if (state.result) {
      $('stale-note').hidden = false;
      $('result').classList.add('is-stale');
      if (reading && isReadingAi()) reading.reset();
    }
  }

  /* ---------- 입력 수집 ---------- */
  function num(id) {
    var v = $(id).value.trim();
    if (v === '') return NaN;
    return Number(v);
  }
  // type=number에 잘못된 문자가 있으면 value가 ''가 되므로(validity.badInput) 빈칸과 구분한다
  function isBadInput(id) {
    var v = $(id).validity;
    return !!(v && v.badInput);
  }
  // 선택 입력 숫자: 빈칸=null, 잘못된 입력=NaN
  function optNum(id) {
    if (isBadInput(id)) return NaN;
    return $(id).value.trim() === '' ? null : num(id);
  }

  function collect(prefix, settings, instantChoice) {
    var errors = [];
    function value(id) { return $(prefix + id).value.trim(); }
    var input = {
      calendar: radioValue(prefix + 'calendar') === 'lunar' ? 'lunar' : 'solar',
      date: { year: num(prefix + 'year'), month: num(prefix + 'month'), day: num(prefix + 'day') },
      leap: $(prefix + 'leap').checked,
      time: null, place: null, sex: radioValue(prefix + 'sex'), instantChoice: instantChoice
    };
    if (!Number.isInteger(input.date.year) || !Number.isInteger(input.date.month) || !Number.isInteger(input.date.day)) {
      errors.push({ field: 'date', message: '연·월·일을 숫자로 입력하세요.' });
    }
    if (!$(prefix + 'time-unknown').checked) {
      var tv = value('time');
      var m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(tv);
      if (!m) errors.push({ field: 'time', message: '출생 시각을 입력하거나 “시각 모름”을 선택하세요.' });
      else {
        var sec = optNum(prefix + 'second');
        if (sec === null) sec = m[3] ? +m[3] : 0;
        if (!Number.isInteger(sec) || sec < 0 || sec > 59) errors.push({ field: 'time', message: '초는 0~59 사이 정수입니다.' });
        input.time = { hour: +m[1], minute: +m[2], second: sec };
      }
    }
    if (radioValue(prefix + 'placeKind') === 'foreign') {
      var lonF = optNum(prefix + 'foreign-lon');
      if (lonF !== null && !isFinite(lonF)) { errors.push({ field: 'longitude', message: MESSAGES.INVALID_LONGITUDE }); lonF = null; }
      input.place = { kind: 'foreign', label: value('foreign-label') || value('zone'), zone: value('zone'), longitudeDeg: lonF };
      if (!input.place.zone) errors.push({ field: 'zone', message: '시간대를 입력하세요. 예: America/New_York' });
      if (settings.longitudeCorrection && lonF === null && !errors.some(function (e) { return e.field === 'longitude'; })) errors.push({ field: 'longitude', message: '경도 보정을 쓰려면 경도를 입력하세요.' });
    } else {
      var city = D.KR_CITIES.find(function (c) { return c.id === value('city'); }) || D.KR_CITIES[0];
      var over = optNum(prefix + 'kr-lon');
      if (over !== null && !isFinite(over)) { errors.push({ field: 'longitude', message: MESSAGES.INVALID_LONGITUDE }); over = null; }
      input.place = { kind: 'kr', label: city.region === city.city ? city.city : city.region + ' ' + city.city, zone: D.KR_ZONE, longitudeDeg: over === null ? city.lon : over, cityLon: city.lon, overridden: over !== null };
    }
    if (input.sex !== 'male' && input.sex !== 'female') errors.push({ field: 'sex', message: MESSAGES.INVALID_SEX });
    return { input: input, settings: settings, errors: errors };
  }

  /* ---------- 오류 표시 ---------- */
  function clearErrors(prefix) {
    var form = $(prefix ? 'partner-form' : 'birth-form');
    form.querySelectorAll('.field-error').forEach(function (e) { e.textContent = ''; });
    form.querySelectorAll('[aria-invalid="true"]').forEach(function (e) { e.removeAttribute('aria-invalid'); });
  }
  function fieldFocusEl(prefix, field) {
    if (field === 'longitude') return $(prefix + (radioValue(prefix + 'placeKind') === 'foreign' ? 'foreign-lon' : 'kr-lon'));
    if (field === 'sex') return doc.querySelector('input[name="' + prefix + 'sex"]');
    if (field === 'fortune') return $('fortune-year');
    return FIELD_TARGET[field] ? $(prefix + FIELD_TARGET[field]) : null;
  }
  function showErrors(prefix, list, focus) {
    var first = null;
    list.forEach(function (e) {
      var box = $(prefix + 'err-' + e.field) || $(prefix + 'err-form');
      box.textContent = box.textContent ? box.textContent + ' ' + e.message : e.message;
      var el = fieldFocusEl(prefix, e.field);
      if (el) { el.setAttribute('aria-invalid', 'true'); if (!first) first = el; }
    });
    if (!focus) return;
    if (first) first.focus(); else $(prefix + 'err-form').scrollIntoView({ block: 'center' });
  }
  function showFormError(msg) { $('err-form').textContent = msg; }

  /* ---------- 계산 ---------- */
  function onCalculate() {
    var c = collect('', S.normalizeSettings({
      ziMode: radioValue('ziMode'),
      longitudeCorrection: $('lon-correction').checked,
      equationOfTime: $('eot').checked,
      kstStandard: $('kst-standard').checked
    }), state.instantChoice);
    var fy = optNum('fortune-year');
    if (fy === null) fy = new Date().getFullYear();
    if (!Number.isInteger(fy) || fy < D.MIN_YEAR || fy > D.MAX_YEAR) {
      c.errors.push({ field: 'fortune', message: '운세 볼 해는 1900~2049 사이 숫자로 적어 주세요.' });
    }
    var r = calculateForm('', c, state, onCalculate, true);
    if (!r) { hideResult(); return; }
    state.fortuneYear = fy;
    state.name = E.cleanName($('name').value);
    state.result = r;
    state.candidateIndex = 0;
    state.fortuneTab = 0;
    if (partner.result && JSON.stringify(partner.result.settings) !== JSON.stringify(r.settings)) calculatePartner(false);
    renderResult(true);
    if (isReadingAi()) runReading();
  }

  function calculateForm(prefix, c, targetState, retry, focus) {
    clearErrors(prefix);
    if (!cal) { $(prefix + 'err-form').textContent = MESSAGES.DEPENDENCY_ERROR; return null; }
    if (c.errors.length) { showErrors(prefix, c.errors, focus); return null; }
    var r = S.calculateBirth(c.input, c.settings, cal);
    if (!r.ok) {
      if (r.code === 'TIME_AMBIGUOUS') renderAmbiguous(prefix, r.details.candidates, targetState, retry);
      var field = r.field;
      // 국내 출생지에서는 시간대 입력칸(err-zone)이 숨겨져 있으므로 폼 공통 오류로 표시
      if (field === 'zone' && c.input.place.kind !== 'foreign') field = 'form';
      showErrors(prefix, [{ field: field, message: MESSAGES[r.code] || ('계산 오류: ' + r.code) }], focus);
      return null;
    }
    return r.value;
  }

  function renderAmbiguous(prefix, cands, targetState, retry) {
    var box = $(prefix + 'ambiguous-options');
    box.textContent = '';
    cands.forEach(function (cd) {
      var lab = doc.createElement('label'); lab.className = 'choice';
      var inp = doc.createElement('input'); inp.type = 'radio'; inp.name = prefix + 'ambiguousChoice'; inp.value = String(cd.utcMs);
      inp.addEventListener('change', function () { targetState.instantChoice = cd.utcMs; retry(); });
      lab.appendChild(inp);
      lab.appendChild(doc.createTextNode(' UTC ' + isoUtc(cd.utcMs) + ' (당시 오프셋 ' + fmtOffset(cd.offsetSec) + ')'));
      box.appendChild(lab);
    });
    $(prefix + 'ambiguous-box').hidden = false;
  }

  function hideResult() {
    state.result = null;
    $('result').hidden = true;
    if (reading) reading.reset();
    if (AI && aiPanes.length) resetAi(null, null);   // 숨긴 결과의 늦은 답은 버린다
  }

  /* ---------- 포맷 ---------- */
  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function fmtDate(d) { return d.year + '-' + pad(d.month) + '-' + pad(d.day); }
  function fmtClock(c, ms) {
    var s = pad(c.hour) + ':' + pad(c.minute) + ':' + pad(c.second);
    if (ms && c.millisecond) s += '.' + pad(c.millisecond, 3);
    return s;
  }
  function fmtOffset(sec) {
    var sign = sec < 0 ? '−' : '+'; sec = Math.abs(sec);
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return 'UTC' + sign + pad(h) + ':' + pad(m) + (s ? ':' + pad(s) : '');
  }
  function fmtMin(m) {
    var r = Math.round(m * 1000) / 1000;
    return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + '분';
  }
  function isoUtc(ms) { return new Date(ms).toISOString().replace('.000Z', 'Z'); }
  function localOf(ms, offsetSec) {
    var f = App.calendar.fieldsOf(ms + offsetSec * 1000);
    return fmtDate(f) + ' ' + fmtClock(f);
  }
  // 절입 현지 시각은 출생 순간이 아니라 '절입 순간'의 오프셋(서머타임 등)으로 환산한다
  function termText(t, zone) {
    if (!t) return '-';
    return t.nameKo + '(' + t.hanja + ') ' + isoUtc(t.utcMs) + ' / 현지 ' + localOf(t.utcMs, cal.offsetAt(t.utcMs, zone));
  }
  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function elementKey(i) { return 'el-' + D.ELEMENT_KEYS[i]; }

  /* ---------- 결과 렌더링 ---------- */
  // fresh=true: 방금 계산한 결과(stale 표시 해제). false: 후보 전환 등 기존 결과 재표시(stale 상태 유지)
  function renderResult(fresh) {
    var res = state.result;
    shareSlot.invalidate();
    $('result').hidden = false;
    if (fresh) {
      $('result').classList.remove('is-stale');
      $('stale-note').hidden = true;
      $('ambiguous-box').hidden = !(res.kind === 'timed' && res.candidates[0].ambiguousCandidates);
    }
    renderCandidates('', state, function () { renderResult(false); });
    var cand = res.candidates[state.candidateIndex];
    var decade = 0;
    interpretation = I.explain(cand.chart, cand.elements, cand.relations, cand.daewoon).map(function (line) {
      line.readingId = AI.readingId(line.kind, line.kind === 'daewoonItem' ? decade++ : 0);
      return line;
    });
    fortunes = fortuneYears().map(function (year) { return S.getFortune(cand.chart, year, res.place.zone, cal); });
    report = null; reportError = null;
    if (fortunes[0] && fortunes[0].ok) {
      try { report = RP.buildReport(res, cand, fortunes[0].value, clockFor(res)); } catch (e) {
        reportError = 'BUILD';
        if (typeof console !== 'undefined') console.error('보고서 생성 실패', e);
      }
    } else reportError = (fortunes[0] && fortunes[0].code) || 'FORTUNE';
    renderName();
    renderChart(cand);
    $('chart-title').textContent = (cand.chart.hour ? '나의 여덟 글자' : '나의 여섯 글자');
    renderElements(cand);
    renderHidden(cand);
    renderDaewoon(res, cand);
    renderInterpretation();
    renderFortune();
    renderReport();
    renderDetails(res, cand);
    renderExtra(res, cand);
    syncReadingMode();
  }

  /* 절입 등 표시 시계: 한국 출생을 UTC+9로 환산했으면 UTC+9, 아니면 출생지 법정시 */
  function clockFor(res) {
    var std = res.place.zone === D.KR_ZONE && res.settings.kstStandard && !res.settings.longitudeCorrection;
    return function (ms) { return cal.fieldsOf(ms + (std ? 32400 : cal.offsetAt(ms, res.place.zone)) * 1000); };
  }

  /* 11차 지침 보고서: 1~7번은 고른 운세(8번) 앞, 9번은 그 뒤 */
  function renderReport() {
    var main = $('report-main'), end = $('report-end');
    main.textContent = ''; end.textContent = '';
    // 보고서가 없으면 PDF와 같은 기본 풀이 카드를 보여 준다
    $('interp-card').hidden = !!report;
    if (!report) {
      if (!reportError) return;
      var box = el('section', 'card report-error');
      box.appendChild(el('h2', 'card-title', '풀이 보고서'));
      box.appendChild(el('p', 'hint', reportError === 'OUT_OF_RANGE' ? '고른 해가 계산 범위(1900~2049년) 밖이에요. 다른 해를 골라 주세요.'
        : reportError === 'BUILD' ? '보고서를 만드는 중 문제가 생겼어요. 아래 기본 풀이를 보여 드려요.'
        : '이 해의 운세를 계산하지 못했어요(' + reportError + '). 아래 기본 풀이를 보여 드려요.'));
      main.appendChild(box);
      return;
    }
    function body(p, b, text) { appendReading(p, b.readingId, text); }
    report.sections.forEach(function (sec) {
      (sec.no < 8 ? main : end).appendChild(E.reportSectionNode(doc, sec, body, { cls: 'card' }));
    });
  }

  /* 이름이 있으면 'OOO 님의 사주' 제목을 보여 준다(textContent로만 넣음). */
  function renderName() {
    var h = $('result-name'), title = E.titleFor(state.name);
    h.textContent = title;
    h.hidden = !title;
  }

  function renderCandidates(prefix, targetState, onChange) {
    var res = targetState.result;
    var box = $(prefix + 'candidate-box'), opts = $(prefix + 'candidate-options');
    opts.textContent = '';
    if (!res || res.kind !== 'untimed' || res.candidates.length < 2) { box.hidden = true; return; }
    box.hidden = false;
    res.candidates.forEach(function (c, i) {
      var lab = el('label', 'choice');
      var inp = doc.createElement('input');
      inp.type = 'radio'; inp.name = prefix + 'candidate'; inp.checked = i === targetState.candidateIndex;
      inp.addEventListener('change', function () { targetState.candidateIndex = i; onChange(); });
      lab.appendChild(inp);
      var ranges = c.ranges.map(function (r) {
        var nextDay = fmtDate(r.localEnd) !== fmtDate(r.localStart);
        return '현지 ' + fmtClock(r.localStart) + ' ~ ' + (nextDay ? '다음 날 ' : '') + fmtClock(r.localEnd) + ' 전 (' + fmtOffset(r.offsetSec) + ')';
      }).join(', ');
      lab.appendChild(doc.createTextNode(' ' + [c.chart.year, c.chart.month, c.chart.day].map(S.pillarText).join(' ') + ' — ' + ranges));
      opts.appendChild(lab);
    });
  }

  /* ---------- 더 보고 싶은 운세 ---------- */
  function initExtra() {
    var form = $('partner-form'), before = $('partner-err-form');
    ['name', 'calendar', 'date', 'time', 'place', 'sex'].forEach(function (name) {
      var section = $('field-' + name).cloneNode(true);
      // 도시 선택지는 복제하고 시간대 추천 목록은 두 폼이 공유한다.
      section.querySelectorAll('datalist').forEach(function (e) { e.remove(); });
      section.querySelectorAll('[id]').forEach(function (e) { e.id = PARTNER + e.id; });
      section.querySelectorAll('[for]').forEach(function (e) { e.htmlFor = PARTNER + e.htmlFor; });
      section.querySelectorAll('[name]').forEach(function (e) { e.name = PARTNER + e.name; });
      section.removeAttribute('id');
      form.insertBefore(section, before);
    });
    syncControls(PARTNER);
    $('extra-options').addEventListener('change', refreshExtra);
    form.addEventListener('submit', function (ev) { ev.preventDefault(); calculatePartner(true); });
    form.addEventListener('input', onPartnerInput);
    form.addEventListener('change', onPartnerInput);
  }

  function onPartnerInput(ev) {
    var t = ev.target;
    if (t.name === PARTNER + 'ambiguousChoice' || t.name === PARTNER + 'candidate') return;
    if (t.id === PARTNER + 'name') {   // 상대 이름은 표시만 바꾼다(계산·AI와 무관)
      if (reading && reading.busy()) reading.reset();
      partner.name = E.cleanName(t.value);
      if (state.result && partner.result) { renderExtra(state.result, state.result.candidates[state.candidateIndex]); shareSlot.invalidate(); }
      return;
    }
    syncControls(PARTNER);
    clearErrors(PARTNER);
    if (changesBirthInstant(t, PARTNER)) clearAmbiguous(PARTNER, partner);
    if (!partner.result) {
      if (reading && reading.busy()) reading.reset();
      return;
    }
    partner.result = null;
    partner.candidateIndex = 0;
    renderCandidates(PARTNER, partner, refreshExtra);
    refreshExtra();
  }

  function calculatePartner(fromForm) {
    var settings = state.result.settings;
    var previous = partner.result && partner.result.candidates[partner.candidateIndex];
    var c = collect(PARTNER, settings, partner.instantChoice);
    partner.name = E.cleanName($(PARTNER + 'name').value);
    partner.result = calculateForm(PARTNER, c, partner, function () { calculatePartner(true); }, fromForm);
    partner.candidateIndex = 0;
    if (previous && previous.key && partner.result) {
      var index = partner.result.candidates.findIndex(function (cand) { return cand.key === previous.key; });
      if (index !== -1) partner.candidateIndex = index;
    }
    renderCandidates(PARTNER, partner, refreshExtra);
    if (fromForm) refreshExtra();
  }

  function renderExtra(res, cand) {
    var topics = Array.from($('extra-options').querySelectorAll('input:checked'), function (input) { return input.value; });
    var compatibility = topics.includes('compatibility');
    var other = compatibility && partner.result ? partner.result.candidates[partner.candidateIndex] : null;
    $('partner-form').hidden = !compatibility;
    var annual = fortunes[0].value;
    var readings = topics.map(function (topic) {
      var groups = topic === 'compatibility'
        ? I.explainCompatibility(other ? S.compareCompatibility(cand, other) : null)
        : I.explainExtraFortune(topic, S.analyzeExtraFortune(topic, cand, res.sex, annual), res.sex);
      var title = I.EXTRA_TITLES[topic];
      if (topic === 'compatibility' && other && partner.name) title += ' · ' + partner.name + ' 님';
      return { title: title, groups: groups, readingId: topic !== 'compatibility' || other ? 'extra-' + topic : '' };
    });
    extra = { topics: topics, readings: readings, partner: other };
    var box = $('extra-readings'); box.textContent = '';
    readings.forEach(function (reading) {
      var section = el('section');
      section.appendChild(el('h3', 'field-label', reading.title));
      var list = el('ul', 'interpretation');
      reading.groups.forEach(function (group) {
        var item = el('li');
        if (group.title) item.appendChild(el('strong', 'interp-title', group.title));
        item.appendChild(el('span', 'interp-text', group.sentences.join(' ')));
        list.appendChild(item);
      });
      section.appendChild(list);
      if (reading.readingId) appendReading(section, reading.readingId, '', '', list);
      box.appendChild(section);
    });
    if (readings.length) box.appendChild(el('p', 'disclaimer', I.EXTRA_NOTE));
  }

  function refreshExtra() {
    var res = state.result;
    if (!res) return;
    var cand = res.candidates[state.candidateIndex];
    renderExtra(res, cand);
    syncReadingMode();
  }

  function glyphCell(isStem, idx, extraCls) {
    var td = el('td', extraCls || '');
    var ch = isStem ? D.STEMS[idx] : D.BRANCHES[idx];
    var ko = isStem ? D.STEMS_KO[idx] : D.BRANCHES_KO[idx];
    var ei = isStem ? D.STEM_ELEMENT[idx] : D.BRANCH_ELEMENT[idx];
    td.appendChild(el('span', 'glyph ' + elementKey(ei), ch));
    td.appendChild(el('span', 'reading', ko + ' · ' + D.ELEMENTS[ei]));
    return td;
  }

  function renderChart(cand) {
    var t = $('chart-table');
    t.textContent = '';
    var keys = PILLAR_KEYS.filter(function (k) { return cand.chart[k]; });
    var thead = el('thead'), hr = el('tr');
    hr.appendChild(el('th', null, ''));
    keys.forEach(function (k) { var th = el('th', null, PILLAR_NAMES[k]); th.scope = 'col'; hr.appendChild(th); });
    thead.appendChild(hr); t.appendChild(thead);
    var tb = el('tbody');
    var rows = [
      ['윗글자 역할', function (k) { var g = cand.relations.pillars[k].stemGod; return el('td', 'ten-god', g ? g.name : '나(일간)'); }],
      ['윗글자', function (k) { return glyphCell(true, cand.chart[k].stemIndex, k === 'day' ? 'day-master' : ''); }],
      ['아랫글자', function (k) { return glyphCell(false, cand.chart[k].branchIndex); }],
      ['아랫글자 역할', function (k) { return el('td', 'ten-god', cand.relations.pillars[k].branchGod.name); }]
    ];
    rows.forEach(function (r) {
      var tr = el('tr'); var th = el('th', null, r[0]); th.scope = 'row'; tr.appendChild(th);
      keys.forEach(function (k) { tr.appendChild(r[1](k)); });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
  }

  function renderElements(cand) {
    var box = $('elements'); box.textContent = '';
    var e = cand.elements;
    e.counts.forEach(function (c, i) {
      var row = el('div', 'element-row');
      row.appendChild(el('span', 'element-name ' + elementKey(i), D.ELEMENTS[i] + ' ' + D.ELEMENTS_HANJA[i]));
      var bar = el('div', 'element-bar'); var fill = el('div', 'element-fill ' + elementKey(i));
      fill.style.width = (e.ratios[i] * 100) + '%';
      bar.appendChild(fill); row.appendChild(bar);
      row.appendChild(el('span', 'element-value', c + '자 · ' + Math.round(e.ratios[i] * 100) + '%'));
      box.appendChild(row);
    });
    box.appendChild(el('p', 'element-total', '분모 ' + e.total + '자 (천간·지지 각 1자, 지장간 제외)'));
  }

  function renderHidden(cand) {
    var t = $('hidden-table'); t.textContent = '';
    var thead = el('thead'), hr = el('tr');
    ['주', '지지', '지장간 (본기부터) · 십신'].forEach(function (h) { hr.appendChild(el('th', null, h)); });
    thead.appendChild(hr); t.appendChild(thead);
    var tb = el('tbody');
    PILLAR_KEYS.forEach(function (k) {
      if (!cand.chart[k]) return;
      var tr = el('tr');
      tr.appendChild(el('th', null, PILLAR_NAMES[k]));
      var b = cand.chart[k].branchIndex;
      tr.appendChild(el('td', null, D.BRANCHES[b] + ' ' + D.BRANCHES_KO[b]));
      tr.appendChild(el('td', null, cand.relations.pillars[k].hidden.map(function (h) {
        return D.STEMS[h.stemIndex] + ' ' + D.STEMS_KO[h.stemIndex] + '(' + h.tenGod.name + ')';
      }).join(' · ')));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
  }

  function renderDaewoon(res, cand) {
    var dw = cand.daewoon;
    var meta = (dw.forward ? '순행' : '역행') + ' (' + (res.sex === 'male' ? '남' : '여') + ', 연간 ' +
      (cand.chart.year.stemIndex % 2 === 0 ? '양' : '음') + ')';
    if (dw.startAge === null) meta += ' · 시각 미상으로 시작 나이 미산출';
    else {
      meta += ' · 기준 절입 ' + termText(dw.targetTerm, res.place.zone) + ' · 절입까지 ' + dw.days + '일 (완전한 24시간 기준) · 시작 나이 ' +
        (dw.startAge === 0 ? '0세 (출생 직후 시작)' : dw.startAge + '세');
    }
    $('daewoon-meta').textContent = meta;
    var t = $('daewoon-table'); t.textContent = '';
    var hr = el('tr'), gr = el('tr');
    var th1 = el('th', null, '나이'); th1.scope = 'row'; hr.appendChild(th1);
    var th2 = el('th', null, '대운'); th2.scope = 'row'; gr.appendChild(th2);
    dw.items.forEach(function (it) {
      hr.appendChild(el('td', null, it.startAge === null ? it.k + '번째' : it.startAge + '~' + it.endAge + '세'));
      var td = el('td');
      td.appendChild(el('span', elementKey(D.STEM_ELEMENT[it.pillar.stemIndex]), D.STEMS[it.pillar.stemIndex]));
      td.appendChild(el('span', elementKey(D.BRANCH_ELEMENT[it.pillar.branchIndex]), D.BRANCHES[it.pillar.branchIndex]));
      gr.appendChild(td);
    });
    var tb = el('tbody'); tb.appendChild(hr); tb.appendChild(gr); t.appendChild(tb);
  }

  function renderInterpretation() {
    var ul = $('interpretation'); ul.textContent = '';
    var group = null;
    interpretation.forEach(function (line) {
      var li = el('li', 'interp-' + line.kind);
      if (line.title) li.appendChild(el('strong', 'interp-title', line.title));
      appendReading(li, line.readingId, line.text, line.detail);
      if (line.kind === 'daewoonItem') {
        if (!group) {
          var gli = el('li', 'interp-daewoon-group');
          var det = el('details', 'interp-more');
          det.appendChild(el('summary', null, '10년마다 바뀌는 계절 자세히 보기'));
          group = el('div', 'interp-daewoon-list');
          det.appendChild(group); gli.appendChild(det); ul.appendChild(gli);
        }
        group.appendChild(li);
        return;
      }
      ul.appendChild(li);
    });
  }

  function renderFortune() {
    var years = fortuneYears();
    if (state.fortuneTab >= years.length) state.fortuneTab = 0;
    var tabs = $('fortune-tabs'); tabs.textContent = '';
    years.forEach(function (y, i) {
      var lab = el('label', 'choice');
      var inp = doc.createElement('input');
      inp.type = 'radio'; inp.name = 'fortuneTab'; inp.checked = i === state.fortuneTab;
      inp.addEventListener('change', function () { state.fortuneTab = i; renderFortune(); });
      lab.appendChild(inp); lab.appendChild(doc.createTextNode(' ' + y + '년'));
      tabs.appendChild(lab);
    });
    var ul = $('fortune-body'); ul.textContent = '';
    var v = fortuneView(fortunes[state.fortuneTab]);
    if (!v.ok) { var e = el('li'); e.appendChild(el('span', 'interp-text', MESSAGES[v.code] || '운세를 계산하지 못했어요.')); ul.appendChild(e); return; }
    var li = el('li', 'interp-fortuneYear');
    var yt = el('strong', 'interp-title');
    yt.appendChild(el('span', 'fz-year-label', v.year + '년 한 해 운세(세운)'));
    yt.appendChild(doc.createTextNode(' '));
    yt.appendChild(el('span', 'fz-ganji', v.ganji));
    yt.appendChild(doc.createTextNode(' '));
    yt.appendChild(el('span', 'fz-badge el-' + v.elKey, v.elName));
    yt.appendChild(doc.createTextNode(' '));
    yt.appendChild(el('span', 'fz-keyword', v.keyword));
    li.appendChild(yt);
    appendReading(li, v.readingId, v.sentences.join(' '));
    ul.appendChild(li);
    v.months.forEach(function (mo) {
      var item = el('li', 'interp-fortuneMonth');
      var t = el('strong', 'interp-title');
      t.appendChild(el('span', 'fz-month', mo.month));
      t.appendChild(doc.createTextNode(' '));
      t.appendChild(el('span', 'fz-term', mo.term));
      t.appendChild(doc.createTextNode(' '));
      t.appendChild(el('span', 'fz-ganji', mo.ganji));
      t.appendChild(doc.createTextNode(' '));
      t.appendChild(el('span', 'fz-keyword', mo.keyword));
      item.appendChild(t);
      appendReading(item, mo.readingId, mo.sentences.join(' '));
      ul.appendChild(item);
    });
    var note = el('li', 'interp-disclaimer');
    note.appendChild(el('span', 'interp-text', I.DISCLAIMER));
    ul.appendChild(note);
  }

  function renderDetails(res, cand) {
    var dl = $('details'); dl.textContent = '';
    function row(k, v) { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v)); }
    var inDate = fmtDate(res.inputDate) + (res.calendar === 'lunar' ? ' (음력' + (res.leap ? ' 윤달' : '') + ')' : ' (양력)');
    row('입력 날짜', inDate);
    row('변환 양력', fmtDate(res.solarDate));
    row('출생지', res.place.label + (res.place.kind === 'kr' && res.place.overridden ? ' (경도 직접 입력)' : ''));
    row('시간대', res.place.zone);
    row('설정', (res.settings.ziMode === 'sameDay' ? '야자시' : '정자시') + ' · 경도 보정 ' + (res.settings.longitudeCorrection ? '켬' : '끔') +
      ' · 균시차 ' + (res.settings.equationOfTime ? '켬' : '끔'));
    row('경도', res.place.longitudeDeg === null || res.place.longitudeDeg === undefined ? '-' : res.place.longitudeDeg + '°');
    if (res.kind === 'timed') {
      var a = cand.applied;
      row('현지 시각', fmtDate(a.localClock) + ' ' + fmtClock(a.localClock));
      row('당시 UTC 오프셋', fmtOffset(a.offsetSec));
      row('서머타임', a.dst.known ? (a.dst.minutes ? '적용 +' + a.dst.minutes + '분' : '없음') : '구분 정보 없음');
      row('실제 UTC 순간', isoUtc(cand.instantMs));
      row('경도 보정', res.settings.longitudeCorrection ? fmtMin(a.longitudeCorrectionMin) : '끔');
      row('균시차', res.settings.equationOfTime ? fmtMin(a.equationOfTimeMin) : '끔');
      row('총 보정', fmtMin(a.totalCorrectionMin));
      row('적용 시각 (날·시 기둥)', fmtDate(a.clock) + ' ' + fmtClock(a.clock, true));
      row('자시 적용 후 일주 날짜', fmtDate(cand.pillarDate) + (fmtDate(cand.pillarDate) !== fmtDate(a.clock) ? ' (자시로 다음 날 적용)' : ''));
      var b = cand.yearMonthBasis;
      row('연주 기준 입춘', termText(b.lichun, res.place.zone) + ' — 출생이 같거나 이후');
      row('월주 기준 절입', termText(b.term, res.place.zone) + ' — 출생이 같거나 이후');
      row('다음 절입', termText(b.nextTerm, res.place.zone) + ' — 출생이 이전');
    } else {
      row('출생 시각', '모름 — 시주·보정 시각·대운 시작 나이 미산출');
      res.intervals.forEach(function (iv, i) {
        row('가능 UTC 구간 ' + (i + 1), isoUtc(iv.startMs) + ' ~ ' + isoUtc(iv.endMs) + ' 전 (' + fmtOffset(iv.offsetSec) + ')');
      });
      row('선택 후보 일주 날짜', fmtDate(cand.pillarDate));
    }
  }


  /* 운세 화면·PDF 공용 표시 데이터 */
  function fortuneView(r) {
    if (!r.ok) return { ok: false, code: r.code };
    var f = r.value, w = I.fortune(f), si = D.STEM_ELEMENT[f.pillar.stemIndex];
    return {
      ok: true, year: f.year, readingId: 'year-' + f.year, ganji: S.pillarText(f.pillar), elKey: D.ELEMENT_KEYS[si],
      elName: D.ELEMENTS[si] + '(' + I.EL_SHORT[si] + ')의 해', keyword: w.yearKeyword, sentences: w.yearSentences,
      months: f.months.map(function (m, i) {
        return {
          readingId: AI.monthReadingId(f.year, i),
          month: m.term.month + '월', term: m.term.day + '일 ' + m.term.nameKo + '(' + w.months[i].termEasy + ')',
          ganji: S.pillarText(m.pillar), keyword: w.months[i].keyword, sentences: w.months[i].sentences
        };
      })
    };
  }

  /* ---------- PDF 받기·보내기 ---------- */
  var shareOpener = null, shareBusy = false;
  var TARGET_LABEL = { email: '이메일', sms: '문자', kakao: '카카오톡', share: '공유', save: 'PDF 저장' };

  function fortuneYears() {
    var ys = [state.fortuneYear];
    if (state.fortuneYear + 1 <= D.MAX_YEAR) ys.push(state.fortuneYear + 1);
    return ys;
  }
  function buildShareModel() {
    var res = state.result, cand = res.candidates[state.candidateIndex];
    var keys = PILLAR_KEYS.filter(function (k) { return cand.chart[k]; });
    function glyph(isStem, idx) {
      var ei = isStem ? D.STEM_ELEMENT[idx] : D.BRANCH_ELEMENT[idx];
      return { ch: isStem ? D.STEMS[idx] : D.BRANCHES[idx], ko: isStem ? D.STEMS_KO[idx] : D.BRANCHES_KO[idx], el: D.ELEMENTS[ei], key: D.ELEMENT_KEYS[ei] };
    }
    var dw = cand.daewoon;
    var lines = interpretation.map(function (line) {
      var answer = readingAnswer(line.readingId);
      return Object.assign({}, line, { text: answer.text || line.text, detail: answer.text ? '' : line.detail, source: answer.source });
    });
    var fortunePages = fortunes.map(fortuneView).filter(function (v) { return v.ok; });
    function applyFortuneAnswer(item) {
      var answer = readingAnswer(item.readingId);
      if (answer.text) item.sentences = [answer.text];
      item.source = answer.source;
    }
    fortunePages.forEach(function (page) {
      applyFortuneAnswer(page);
      page.months.forEach(applyFortuneAnswer);
    });
    var extras = extra.readings.map(function (item) {
      var answer = readingAnswer(item.readingId);
      return { title: item.title, groups: answer.text ? [{ sentences: [answer.text] }] : item.groups, source: answer.source };
    });
    var sd = res.solarDate;
    var model = {
      cover: { name: state.name, dateText: sd.year + '년 ' + sd.month + '월 ' + sd.day + '일' + (res.calendar === 'lunar' ? ' (음력으로 입력)' : ''), sexText: res.sex === 'male' ? '남성' : '여성', placeText: res.place.label },
      chart: keys.map(function (k) {
        var g = cand.relations.pillars[k];
        return { name: PILLAR_NAMES[k], stemGod: g.stemGod ? g.stemGod.name : '나(일간)', stem: glyph(true, cand.chart[k].stemIndex), branch: glyph(false, cand.chart[k].branchIndex), branchGod: g.branchGod.name };
      }),
      elements: cand.elements.counts.map(function (c, i) {
        return { name: D.ELEMENTS[i] + ' ' + D.ELEMENTS_HANJA[i], key: D.ELEMENT_KEYS[i], count: c, pct: Math.round(cand.elements.ratios[i] * 100) };
      }),
      interp: lines.filter(function (l) { return l.kind !== 'daewoonIntro' && l.kind !== 'daewoonItem' && l.kind !== 'disclaimer'; }),
      daewoon: {
        meta: (dw.forward ? '순행' : '역행') + (dw.startAge === null ? ' · 시각을 몰라 시작 나이는 알 수 없어요' : ' · 시작 나이 ' + dw.startAge + '세'),
        items: dw.items.map(function (it) {
          return { age: it.startAge === null ? it.k + '번째' : it.startAge + '~' + it.endAge + '세',
            stem: D.STEMS[it.pillar.stemIndex], stemKey: D.ELEMENT_KEYS[D.STEM_ELEMENT[it.pillar.stemIndex]],
            branch: D.BRANCHES[it.pillar.branchIndex], branchKey: D.ELEMENT_KEYS[D.BRANCH_ELEMENT[it.pillar.branchIndex]] };
        }),
        lines: lines.filter(function (l) { return l.kind === 'daewoonIntro' || l.kind === 'daewoonItem'; })
      },
      fortunes: fortunePages,
      extra: extras,
      extraNote: I.EXTRA_NOTE,
      report: report ? report.sections : null,
      answers: report ? RP.readingBlocks(report).reduce(function (o, x) { o[x.block.readingId] = readingAnswer(x.block.readingId); return o; }, {}) : null,
      readingStatus: isReadingAi() ? readingCountLines().join(' / ') : '',
      ai: isReadingAi() ? null : aiShareBlocks(),
      aiTitle: isReadingAi() ? '' : aiShareTitle(),
      disclaimer: I.DISCLAIMER
    };
    var f0 = fortunePages[0], sample = '', sampleP = '';
    // 요약 한 줄은 고른 순서에서 먼저 답한 AI 하나의 글이고, 출처도 그 AI만 적는다
    if (isReadingAi()) readingProviders().some(function (p) {
      var sec = reading.readers[p].state.sections, t = sec[f0 && f0.readingId] || Object.values(sec)[0];
      if (t) { sample = t; sampleP = p; }
      return !!t;
    });
    var summary = E.summaryText({
      name: state.name, dateText: sd.year + '.' + pad(sd.month) + '.' + pad(sd.day), sexText: model.cover.sexText, placeText: res.place.label,
      chartText: keys.map(function (k) { return S.pillarText(cand.chart[k]); }).join(' '),
      elementsText: cand.elements.counts.map(function (c, i) { return D.ELEMENTS[i] + c; }).join(' '),
      year: f0 ? f0.year : null, yearKeyword: f0 ? f0.keyword : '', yearLine: f0 && !sample ? f0.sentences[0] : '',
      readingSource: isReadingAi() ? (sample ? aiLabel(sampleP) + ' 풀이' : '기본 풀이') : '',
      readingLine: sample ? sample.split('\n')[0] : ''
    });
    return { model: model, summary: G.text(summary), fileName: E.pdfFileName(sd, state.name) };
  }

  function loadHtml2pdf() {
    if (root.html2pdf) return Promise.resolve();
    return new Promise(function (ok, fail) {
      var sc = doc.createElement('script');
      sc.src = 'vendor/html2pdf.bundle.min.js';
      sc.onload = ok;
      sc.onerror = function () { fail(new Error('PDF 도구를 불러오지 못했어요. vendor 폴더를 확인해 주세요.')); };
      doc.head.appendChild(sc);
    });
  }
  function makePdf(built, ctl) {
    function check() { if (ctl && ctl.cancelled) { var e = new Error('cancelled'); e.code = 'ABORTED'; throw e; } }
    return loadHtml2pdf().then(function () {
      check();
      var host = el('div', 'pdf-host');
      var pdf = E.buildPdfNode(doc, built.model);
      if (built.model.readingStatus) pdf.prepend(el('p', 'pdf-reading-source', built.model.readingStatus));
      G.node(pdf);   // 15차: PDF도 한자어 옆 한글 풀이
      host.appendChild(pdf);
      doc.body.appendChild(host);
      // 화면이 스크롤된 채로 그리면 html2canvas가 빈 쪽을 만들므로 맨 위로 올렸다가 되돌린다
      var sx = root.pageXOffset || 0, sy = root.pageYOffset || 0;
      root.scrollTo({ left: 0, top: 0, behavior: 'instant' });
      function restore() { host.remove(); root.scrollTo({ left: sx, top: sy, behavior: 'instant' }); }
      var ready = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
      return ready.then(function () {
        check();
        // 캔버스 한 변이 16384px를 넘으면 브라우저가 빈 그림을 만들므로, 쪽 나눔 여백(약 +40%)까지 계산해 배율을 낮춘다
        var scale = Math.max(1, Math.min(2, 14000 / (host.offsetHeight * 1.5 || 1)));
        var canvasOptions = { scale: scale, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 };
        var pageSize, pagePixels;
        return root.html2pdf().set({
          margin: [12, 10, 14, 10], filename: built.fileName, image: { type: 'jpeg', quality: 0.95 },
          // 복제 화면과 현재 화면의 폭을 맞춰 가운데 정렬된 PDF가 잘리지 않게 한다.
          html2canvas: canvasOptions,
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'], before: '.pdf-break', avoid: ['.pdf-avoid', '.pdf-h2', '.pdf-item-title', '.pdf-ai-h'] }
        }).get('pageSize', function (size) {
          pageSize = size;
          // 쪽 나눔에 쓰는 CSS 높이가 배율을 적용한 뒤에도 정수 픽셀이 되게 한다.
          pagePixels = Math.round(size.inner.px.height * scale);
          canvasOptions.scale = pagePixels / size.inner.px.height;
        }).from(host.firstChild).toCanvas().get('canvas', function (canvas) {
          // html2pdf는 floor(캔버스 폭 × ratio)로 자른다. 쪽 나눔과 같은 높이를 쓴다.
          pageSize.inner.ratio = (pagePixels + 0.5) / canvas.width;
        }).outputPdf('blob');
      }).then(function (blob) { restore(); return blob; }, function (e) { restore(); throw e; });
    }).then(function (blob) {
      var file;
      try { file = new root.File([blob], built.fileName, { type: 'application/pdf' }); } catch (e) { file = null; }
      return { blob: blob, file: file };
    });
  }
  /* 실패한 PDF는 칸에서 빠져 다음에 새로 만든다. 결과·AI 풀이가 바뀌면 invalidate, 모달을 닫으면 진행 중 작업을 취소한다. */
  var shareSlot = AI.makeSlot(function () {
    var built = buildShareModel(), ctl = { cancelled: false };
    return { built: built, promise: makePdf(built, ctl), cancel: function () { ctl.cancelled = true; } };
  });
  function getShare() { return shareSlot.get(); }

  function shareStatus(msg) { $('share-status').textContent = msg; }
  function modalButtons() { return Array.prototype.slice.call($('share-modal').querySelectorAll('button')); }
  function openShare() {
    if (reading.busy()) return;
    if ($('result').classList.contains('is-stale')) { $('stale-note').hidden = false; return; }
    shareOpener = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : $('share-btn');
    var m = $('share-modal');
    m.hidden = false;
    Array.prototype.forEach.call(doc.body.children, function (c) { if (c !== m && 'inert' in c) c.inert = true; });
    shareStatus('');
    try { getShare(); } catch (e) { shareStatus('PDF를 준비하지 못했어요. 다시 시도해 주세요.'); }
    modalButtons()[0].focus();
  }
  function closeShare() {
    $('share-modal').hidden = true;
    shareSlot.cancelPending();
    Array.prototype.forEach.call(doc.body.children, function (c) { if ('inert' in c) c.inert = false; });
    if (shareOpener && shareOpener.focus) shareOpener.focus();
  }
  function downloadPdf(blob, name) {
    var url = root.URL.createObjectURL(blob);
    var a = doc.createElement('a');
    a.href = url; a.download = name; doc.body.appendChild(a); a.click(); a.remove();
    root.setTimeout(function () { root.URL.revokeObjectURL(url); }, 10000);
  }
  function onShareTarget(target) {
    if (shareBusy) return;
    shareBusy = true;
    $('share-modal').setAttribute('aria-busy', 'true');
    shareStatus('PDF를 만드는 중이에요. 잠시만 기다려 주세요.');
    var c;
    try { c = getShare(); } catch (e) { shareBusy = false; shareStatus('PDF를 만들지 못했어요. 다시 시도해 주세요.'); return; }
    var label = TARGET_LABEL[target], b = c.built, nav = root.navigator;
    c.promise.then(function (pdf) {
      if (target === 'save') { downloadPdf(pdf.blob, b.fileName); shareStatus('PDF를 저장했어요: ' + b.fileName); return; }
      var data = pdf.file ? { files: [pdf.file], title: '사주 풀이 정리본', text: b.summary } : null;
      var canShare = false;
      try { canShare = !!(data && nav.share && nav.canShare && nav.canShare({ files: data.files })); } catch (e) { canShare = false; }
      function fallback() {
        downloadPdf(pdf.blob, b.fileName);
        if (target === 'email') {
          shareStatus('PDF를 저장했어요. 메일 앱이 열리면 저장된 ' + b.fileName + '을 첨부해 주세요.');
          root.location.href = 'mailto:?subject=' + encodeURIComponent('사주 풀이 정리본') + '&body=' + encodeURIComponent(b.summary);
        } else if (target === 'sms') {
          shareStatus('PDF를 저장했어요. 문자 앱에는 요약만 들어가요. 파일은 직접 첨부해 주세요.');
          root.location.href = 'sms:?&body=' + encodeURIComponent(b.summary);
        } else if (target === 'kakao') {
          shareStatus('PDF를 저장했어요. 카카오톡을 열고 저장한 파일을 보내 주세요.');
        } else {
          shareStatus('이 기기에서는 바로 공유할 수 없어서 PDF를 저장했어요.');
        }
      }
      if (!canShare) { fallback(); return; }
      shareStatus('공유창이 열리면 ' + (target === 'share' ? '보낼 앱' : "'" + label + "'") + '을(를) 골라 주세요.');
      return nav.share(data).then(function () { shareStatus('공유창을 닫았어요.'); }, function (e) {
        if (e && e.name === 'AbortError') shareStatus('보내기를 취소했어요.'); else fallback();
      });
    }).catch(function (e) {
      shareStatus((e && e.message) || 'PDF를 만들지 못했어요. 다시 시도해 주세요.');
    }).then(function () { shareBusy = false; $('share-modal').removeAttribute('aria-busy'); });
  }
  /* ---------- AI 풀이(GPT·Claude·Gemini, 두 AI 비교) ---------- */
  var keyGuards = {}, aiStores = {}, settingsMsgs = {}, aiPanes = [], aiSnapshot = null, aiShareSig = '';
  function aiStore(provider) { return aiStores[provider]; }
  function aiLabel(provider) { return AI.PROVIDERS[provider].label; }
  function settingsProvider() { var r = document.querySelector('input[name="ai-settings-provider"]:checked'); return r ? r.value : 'gpt'; }
  /* 설정 안내는 AI별로 기억하고, 그 AI 설정을 볼 때만 보여 준다(다른 AI 화면을 덮지 않고, 돌아와도 남아 있게). */
  function setMsg(provider, text) {
    settingsMsgs[provider] = text || '';
    if (settingsProvider() === provider) $('ai-settings-msg').textContent = settingsMsgs[provider];
  }
  /* 저장된 모델(없으면 목록 기본값). 설정에서 보고 있는 서비스는 입력창 값을 쓴다. */
  /* 모델이 비면 ''(요청을 보내지 않음). 목록이 있으면 목록 안의 모델만 쓴다. */
  function aiModelFor(provider) {
    var st = aiStore(provider), list = st.getModels();
    if (provider === settingsProvider()) {
      var sel = $('ai-model'), tx = $('ai-model-text');
      if (!sel.hidden) return sel.value.trim();
      var v = tx.value.trim();
      if (v) return v;
    }
    var m = st.getModel();
    if (list.length) return list.indexOf(m) >= 0 ? m : '';
    return m || (provider === 'claude' ? AI.CLAUDE_DEFAULT_MODEL : '');
  }
  /* 저장된 모델이 목록에 없으면 지우고 기본값(정할 수 없으면 빈 값)으로 바꾼다. */
  function normalizeModel(provider) {
    var st = aiStore(provider), list = st.getModels(), cur = st.getModel();
    if (!list.length || list.indexOf(cur) >= 0) return cur;
    var use = AI.pickDefaultModel(list, provider);
    if (!st.setModel(use)) setMsg(provider, '이 브라우저에서는 모델을 저장할 수 없어요.');
    return use;
  }
  function showAiText(n, text) {
    var out = $('ai-output-' + n); out.textContent = '';
    var ul = null;
    AI.parseBlocks(text).forEach(function (b) {
      if (b.type === 'h') { ul = null; out.appendChild(el('h4', null, b.text)); }
      else if (b.type === 'li') { if (!ul) { ul = el('ul'); out.appendChild(ul); } ul.appendChild(el('li', null, b.text)); }
      else { ul = null; out.appendChild(el('p', null, b.text)); }
    });
  }
  function renderPane(pane) {
    var n = pane.id, st = pane.status, err = pane.error;
    $('ai-provider-' + n).value = pane.provider;
    showAiText(n, pane.text);
    $('ai-error-' + n).textContent = (st === 'error' && err) ? err.message : '';
    var msg = '';
    if (st === 'busy') msg = aiLabel(pane.provider) + '가 풀이를 쓰는 중이에요...';
    else if (st === 'done') msg = pane.cached ? '저장해 둔 풀이예요. 새로 받으려면 "새로 받기"를 눌러요.' : '다 됐어요. 참고용으로만 봐 주세요.';
    else if (st === 'stopped') msg = pane.text ? '멈췄어요. 여기까지 받은 부분은 저장하지 않아요.' : '멈췄어요.';
    else if (st === 'error') msg = pane.text ? '여기까지 받은 부분은 저장하지 않았어요. 아래 기본 풀이는 그대로예요.' : (err && (err.code === 'NO_KEY' || err.code === 'NO_MODEL') ? '' : '아래 기본 풀이는 그대로 볼 수 있어요.');
    $('ai-stop-' + n).hidden = st !== 'busy';
    if (msg && st !== 'idle' && pane.model) msg += ' (모델: ' + pane.model + ')';   // 실제로 답한 모델
    $('ai-status-' + n).textContent = msg;
    $('ai-refresh-' + n).hidden = !state.result || st === 'busy' || st === 'idle' || !!(err && (err.code === 'NO_KEY' || err.code === 'NO_MODEL'));
    syncShareSig();
  }
  /* PDF는 '완료된 답 목록'이 바뀔 때만 새로 만든다(받는 중 조각마다 취소하지 않음). */
  function syncShareSig() {
    var sig = JSON.stringify(AI.completedAnswers(activePanes()));
    if (sig !== aiShareSig) { aiShareSig = sig; shareSlot.invalidate(); }
  }
  function activePanes() { return $('ai-compare').checked ? aiPanes : aiPanes.slice(0, 1); }
  function syncProviderChoices() {
    // 비교할 때 두 칸은 서로 다른 AI만 고를 수 있다.
    var cmp = $('ai-compare').checked;
    aiPanes.forEach(function (p, i) {
      var other = aiPanes[1 - i];
      Array.prototype.forEach.call($('ai-provider-' + p.id).options, function (o) { o.disabled = cmp && o.value === other.provider; });
    });
  }
  /* 서비스·모델·키가 바뀌면 그 서비스를 쓰는 칸만 새로 맞춘다. */
  function refreshPanesFor(provider) {
    if (isReadingAi()) {
      if (readingProviders().indexOf(provider) >= 0) reading.readers[provider].reset();
      return;
    }
    // 받는 중인 칸도 멈추고 새 설정으로 맞춘다(이전 모델·키로 받은 답이 남지 않게).
    aiPanes.forEach(function (p) { if (p.provider === provider) p.reset(aiSnapshot); });
  }
  function refreshAiKeyState() {
    var p = settingsProvider(), st = aiStore(p), k = st.getKey();
    $('ai-key-state').textContent = !k ? aiLabel(p) + ' 키가 아직 없어요.'
      : (st.isSessionKey() ? '이번 탭에서만 쓰는 키: ••••' : '이 기기에 저장된 키: ••••') + AI.lastFour(k);
    $('ai-key').value = '';
    $('ai-key').placeholder = AI.PROVIDERS[p].keyHint;
    $('ai-key-once').checked = st.isSessionKey();
  }
  function fillModels(provider, list, selected) {
    var sel = $('ai-model'), tx = $('ai-model-text');
    sel.textContent = '';
    if (list && list.length) {
      var pick = list.indexOf(selected) >= 0 ? selected : AI.pickDefaultModel(list, provider);
      if (!pick) { var o0 = doc.createElement('option'); o0.value = ''; o0.textContent = '모델을 골라 주세요'; sel.appendChild(o0); }
      list.forEach(function (id) { var o = doc.createElement('option'); o.value = id; o.textContent = id; sel.appendChild(o); });
      sel.value = pick || '';
      sel.hidden = false; tx.hidden = true;
    } else {
      sel.hidden = true; tx.hidden = false;
      tx.value = selected || (provider === 'claude' ? AI.CLAUDE_DEFAULT_MODEL : '');
      tx.placeholder = provider === 'claude' ? '예: ' + AI.CLAUDE_DEFAULT_MODEL : provider === 'gemini' ? '예: gemini-2.5-flash' : '예: gpt-5-mini';
    }
  }
  function showSettingsFor(provider) {
    refreshAiKeyState();
    var st = aiStore(provider);
    fillModels(provider, st.getModels(), normalizeModel(provider));
    $('ai-settings-msg').textContent = settingsMsgs[provider] || '';
  }
  function initAi() {
    var ls = null, ss = null;
    try { ls = root.localStorage; } catch (e) { ls = null; }
    try { ss = root.sessionStorage; } catch (e) { ss = null; }
    var noLs = { getItem: function () { return null; }, setItem: function () { throw new Error('x'); }, removeItem: function () {} };
    AI.PROVIDER_IDS.forEach(function (p) { aiStores[p] = AI.makeStore(ls || noLs, ss, p); keyGuards[p] = AI.makeGuard(); normalizeModel(p); });
    var deps = {
      fetchFn: function (u, o) { return root.fetch(u, o); },
      storeFor: aiStore, modelFor: aiModelFor, onChange: renderPane,
      makeController: function () { return typeof root.AbortController === 'function' ? new root.AbortController() : null; }
    };
    reading = makeReadingGroup(deps.fetchFn, showReading);
    $('reading-rewrite').addEventListener('click', runReading);
    syncReadingMode();
    aiPanes = [AI.makePane(1, deps), AI.makePane(2, deps)];
    aiPanes[0].provider = $('ai-provider-1').value || 'gpt';
    if (!$('ai-provider-2').value) $('ai-provider-2').value = 'claude';
    aiPanes[1].provider = $('ai-provider-2').value || 'claude';
    showSettingsFor(settingsProvider());
    syncProviderChoices();

    $('ai-settings-provider').addEventListener('change', function () { showSettingsFor(settingsProvider()); }); /* 라디오 change가 fieldset으로 올라옴 */
    function onModelChange(v) {
      var p = settingsProvider();
      setMsg(p, aiStore(p).setModel(v) ? '' : '이 브라우저에서는 모델을 저장할 수 없어요.');
      refreshPanesFor(p);
    }
    $('ai-model').addEventListener('change', function () { onModelChange($('ai-model').value); });
    $('ai-model-text').addEventListener('input', function () {
      if (isReadingAi() && readingProviders().indexOf(settingsProvider()) >= 0) reading.readers[settingsProvider()].reset();
    });
    $('ai-key').addEventListener('input', function () {
      if (reading.readers[settingsProvider()].state.busy && readingProviders().indexOf(settingsProvider()) >= 0) reading.readers[settingsProvider()].reset();
    });
    $('ai-model-text').addEventListener('change', function () { onModelChange($('ai-model-text').value.trim()); });
    $('ai-key-clear').addEventListener('click', function () {
      var p = settingsProvider();
      keyGuards[p].next();   // 이 서비스의 진행 중이던 모델 목록 응답은 버린다
      var ok = aiStore(p).clearKey(); refreshAiKeyState(); fillModels(p, [], aiStore(p).getModel());
      setMsg(p, ok ? aiLabel(p) + ' 키를 지웠어요.' : '키를 다 지우지 못했어요. 브라우저의 사이트 데이터를 직접 지워 주세요.');
      refreshPanesFor(p);
    });
    $('ai-key-save').addEventListener('click', function () {
      var p = settingsProvider(), st = aiStore(p);
      var k = $('ai-key').value.trim();
      if (!k) { setMsg(p, '키를 넣어 주세요.'); return; }
      var once = $('ai-key-once').checked;
      if (!st.setKey(k, !once)) {
        refreshAiKeyState();
        setMsg(p, st.getKey() === k ? '키는 담았지만 예전 키를 지우지 못했어요.' : '이 브라우저에서는 키를 저장할 수 없어요.');
        if (isReadingAi()) refreshPanesFor(p);
        return;
      }
      refreshAiKeyState(); refreshPanesFor(p);
      setMsg(p, '모델 목록을 가져오는 중이에요...');
      var tk = keyGuards[p].next();
      /* 응답은 요청을 보낸 서비스에 저장한다. 그사이 설정에서 다른 AI를 보고 있어도 버리지 않는다. */
      function fail(text) {
        // 직접 적을 수 있게 입력란을 열고 지금 모델 이름을 채운다.
        if (settingsProvider() === p) fillModels(p, [], aiModelFor(p) || st.getModel());
        setMsg(p, text);
      }
      AI.listModels(function (u, o) { return root.fetch(u, o); }, k, { provider: p }).then(function (ids) {
        if (!keyGuards[p].isCurrent(tk)) return;
        var before = aiModelFor(p);
        var r = AI.applyModelList(st, ids, p);   // 목록에 없는 저장 모델은 지운다(0개여도)
        if (settingsProvider() === p) fillModels(p, ids, r.model);
        var head = (once ? '이번 탭에서만 쓰도록 담았어요. ' : '저장했어요. ');
        setMsg(p, head + (!ids.length ? '쓸 수 있는 모델이 목록에 없어요. 모델 이름을 직접 적어 주세요.' : r.model ? '모델: ' + r.model : '쓸 모델을 골라 주세요.') +
          (r.saved ? '' : ' (모델 목록은 이 브라우저에 저장하지 못했어요.)'));
        if (aiModelFor(p) !== before) refreshPanesFor(p);   // 쓰는 모델이 실제로 바뀐 경우에만 칸을 다시 맞춘다
      }, function (e) {
        if (!keyGuards[p].isCurrent(tk)) return;
        var why = e && e.code === 'UNAUTHORIZED' ? '키 확인 필요' : e && e.code === 'RATE_LIMIT' ? '요청이 너무 많음' : e && e.code === 'HTTP' ? 'AI 쪽 문제' : '연결 문제';
        fail('키는 저장했어요. 모델 목록은 못 가져왔어요(' + why + '). 모델 이름을 직접 적어 주세요.');
      }).catch(function () {
        if (!keyGuards[p].isCurrent(tk)) return;
        fail('키는 저장했어요. 모델 이름을 직접 적어 주세요.');
      });
    });
    $('ai-compare').addEventListener('change', function () {
      var on = $('ai-compare').checked, p2 = aiPanes[1];
      if (on && p2.provider === aiPanes[0].provider) {
        p2.provider = AI.PROVIDER_IDS.filter(function (x) { return x !== aiPanes[0].provider; })[0];
      }
      if (on) p2.reset(aiSnapshot); else p2.reset(null);
      $('ai-pane-2').hidden = !on;
      syncProviderChoices();
    });
    aiPanes.forEach(function (pane) {
      var n = pane.id;
      $('ai-provider-' + n).addEventListener('change', function () {
        pane.setProvider($('ai-provider-' + n).value, aiSnapshot);
        syncProviderChoices();
      });
      $('ai-refresh-' + n).addEventListener('click', function () { runAi(true, n); });
      $('ai-stop-' + n).addEventListener('click', function () { stopAiPane(n); });
    });
    $('ai-btn').addEventListener('click', function () { runAi(false); });
  }
  function aiInput(res, cand) {
    return {
      sex: res.sex, chart: cand.chart, elements: cand.elements, relations: cand.relations,
      daewoon: cand.daewoon,
      fortunes: fortunes.filter(function (r) { return r.ok; }).map(function (r) { return r.value; }),
      extra: { topics: extra.topics, partner: extra.partner, annual: fortunes[0].value }
    };
  }
  /* 두 칸이 같은 계산값·같은 문장을 쓰도록 한 번만 만든다. */
  function makeSnapshot(res, cand) {
    var payload = AI.buildPayload(aiInput(res, cand));
    return { payload: payload, messages: AI.buildMessages(payload), maxTokens: payload.extra ? 2400 : undefined };
  }
  /* 결과가 다시 그려질 때: 모든 칸의 이전 요청을 무효화하고, 저장해 둔 답이 있으면 보여 주기 */
  function resetAi(res, cand) {
    aiSnapshot = res && cand && !isReadingAi() ? makeSnapshot(res, cand) : null;
    aiPanes.forEach(function (p, i) { p.reset(i === 0 || $('ai-compare').checked ? aiSnapshot : null); });
  }
  function stopAiPane(n) { var p = aiPanes[n - 1]; if (p) p.stop(); }
  /* paneId가 없으면 보이는 칸 모두를 이어서 시작한다(첫 답을 기다리지 않고 동시에 진행). */
  function runAi(force, paneId) {
    if (!state.result || isReadingAi()) return;
    if (!aiSnapshot) { var res = state.result; aiSnapshot = makeSnapshot(res, res.candidates[state.candidateIndex]); }
    var snap = aiSnapshot;
    var targets = paneId ? [aiPanes[paneId - 1]] : activePanes();
    targets.forEach(function (p) { p.start(snap, force); });
    if (targets.some(function (p) { return p.error && (p.error.code === 'NO_KEY' || p.error.code === 'NO_MODEL'); })) {
      var bad = targets.filter(function (p) { return p.error && (p.error.code === 'NO_KEY' || p.error.code === 'NO_MODEL'); })[0];
      doc.querySelector('input[name="ai-settings-provider"][value="' + bad.provider + '"]').checked = true;
      showSettingsFor(bad.provider);
      $('ai-settings').open = true;
    }
  }
  /* PDF용: 화면 순서대로 완료된 답만. GPT 한 칸일 때만 제목 없이, 그 밖에는 어느 AI의 답인지 소제목을 붙인다. */
  function aiShareBlocks() {
    var answers = AI.completedAnswers(activePanes());
    if (!answers.length) return null;
    if (answers.length === 1) return AI.parseBlocks(answers[0].text);
    var out = [];
    answers.forEach(function (a) {
      out.push({ type: 'h', text: a.label + '가 쓴 풀이' });
      AI.parseBlocks(a.text).forEach(function (b) { out.push(b); });
    });
    return out;
  }
  /* PDF 구역 제목: 실린 답의 AI 이름 */
  function aiShareTitle() {
    var names = AI.completedAnswers(activePanes()).map(function (a) { return a.label; });
    return names.length ? 'AI 풀이 (' + names.join('·') + ')' : 'AI 풀이';
  }

  /* ---------- 계산 결과 안의 AI 풀이 ---------- */
  var READING_STATUS = {
    SETTINGS: 'AI 설정에서 키와 모델을 확인해 주세요.',
    MISSING: 'AI가 쓰지 못한 항목은 기본 풀이로 보여 드려요.',
    PARTIAL: '답이 중간에 끊겼어요. 빈 칸은 기본 풀이로 보여 드려요.',
    REFUSAL: 'AI가 이번 풀이를 쓰지 않았어요. 기본 풀이를 보여 드려요.',
    NETWORK: 'AI에 연결할 수 없어요. 기본 풀이를 보여 드려요.',
    RATE_LIMIT: 'AI 사용 한도에 닿았어요. 기본 풀이를 보여 드려요.',
    UNAUTHORIZED: 'AI 설정에서 키를 확인해 주세요. 기본 풀이를 보여 드려요.',
    SERVICE: 'AI에 문제가 생겼어요. 기본 풀이를 보여 드려요.'
  };
  function isReadingAi() { return $('reading-ai').checked; }

  var requestedIds = [];
  function readingIds() {
    var ids = report ? RP.readingBlocks(report).map(function (x) { return x.block.readingId; }) : [];
    extra.readings.forEach(function (item) { if (item.readingId) ids.push(item.readingId); });
    return ids;
  }

  /* 13차: 고른 AI(하나 또는 둘). 화면 순서는 GPT → Claude. */
  function readingProviders() {
    return Array.prototype.filter.call(doc.querySelectorAll('input[name="reading-provider"]'), function (i) { return i.checked; })
      .map(function (i) { return i.value; });
  }
  /* AI마다 따로 받는 창구를 묶는다. 같은 화면을 함께 쓰므로 바뀔 때마다 한 번에 다시 그린다. */
  function makeReadingGroup(fetchFn, onChange) {
    var readers = {};
    AI.PROVIDER_IDS.forEach(function (p) { readers[p] = AI.makeReading(fetchFn, function () { onChange(); }); });
    return {
      readers: readers,
      busy: function () { return Object.keys(readers).some(function (p) { return readers[p].state.busy; }); },
      reset: function (code) { Object.keys(readers).forEach(function (p) { readers[p].reset(code); }); }
    };
  }
  function readingCountLines() {
    var ids = readingIds(), ps = readingProviders();
    return ps.map(function (p) {
      var r = reading.readers[p].state, t = AI.readingCountText(ids, r);
      if (ps.length < 2) return t;
      if (!r.busy && !r.provider && !r.code) t = '아직 받지 않았어요';
      else if (!r.busy) t = 'AI가 쓴 칸 ' + ids.filter(function (id) { return !!r.sections[id]; }).length + '개 · 못 쓴 칸 ' +
        ids.filter(function (id) { return !r.sections[id]; }).length + '개';
      return aiLabel(p) + ': ' + t;
    });
  }

  /* 요청했는데 이 AI가 다 끝내고도 쓰지 못한 칸(화면·PDF 공통 판정). 설정 변경으로 초기화된 AI는 실패가 아니다. */
  function readingFailed(p, id) {
    var r = reading.readers[p].state;
    return requestedIds.indexOf(id) >= 0 && !r.busy && !r.sections[id] && (!!r.provider || !!r.code);
  }
  /* slot 0·1 = 화면의 첫째·둘째 AI. slot을 빼면(PDF) 둘째 AI 답까지 이름을 붙여 합친다. */
  function readingAnswer(id, slot) {
    if (!id || !isReadingAi() || !reading) return { text: '', source: '' };
    var ps = readingProviders();
    if (slot === undefined && ps.length > 1) {
      var parts = ps.filter(function (p) { return !!reading.readers[p].state.sections[id]; });
      if (!parts.length) return { text: '', source: reading.busy() ? '' : '기본' };
      // 화면과 같은 순서(고른 순서)로 답 또는 '쓰지 못했어요'를 넣는다
      return {
        text: ps.map(function (p) {
          var t = reading.readers[p].state.sections[id];
          return t ? '[' + aiLabel(p) + ']\n' + t : readingFailed(p, id) ? '[' + aiLabel(p) + ']\n이 칸은 쓰지 못했어요.' : '';
        }).filter(Boolean).join('\n\n'),
        source: parts.map(aiLabel).join('·') + ' 풀이'
      };
    }
    var p = ps[slot || 0];
    if (!p) return { text: '', source: '' };
    var r = reading.readers[p].state, text = r.sections[id] || '';
    return { text: text, source: text ? aiLabel(p) + ' 풀이' : r.busy ? '' : '기본' };
  }

  function appendReading(parent, id, text, detail, fallback) {
    var body = el('span', 'interp-text', text);
    var notes = detail ? el('span', 'detail', detail) : null;
    // 읽는 순서: AI 이름 → 그 AI의 풀이 (스크린리더도 같은 순서)
    var source = id ? el('span', 'reading-source') : null;
    if (source) parent.appendChild(source);
    parent.appendChild(body);
    if (notes) parent.appendChild(notes);
    if (!id) return;
    // 둘째·셋째 AI 칸: AI를 여럿 골랐을 때만 보인다
    var alts = [];
    for (var k = 1; k < AI.PROVIDER_IDS.length; k++) {
      var altSource = el('span', 'reading-source reading-alt-source'), alt = el('span', 'interp-text reading-alt');
      alt.hidden = true; altSource.hidden = true;
      parent.appendChild(altSource); parent.appendChild(alt);
      alts.push({ body: alt, source: altSource });
    }
    body.dataset.readingId = id;
    readingNodes.set(body, { text: text, notes: notes, source: source, fallback: fallback, alts: alts });
    updateReadingNode(body);
  }

  /* AI를 여럿 고르면: 각 AI가 쓴 답만 그 AI 이름 아래에 보인다. 못 쓴 AI는 '쓰지 못했어요'.
     어느 AI도 쓰지 못한 칸만 기본 풀이를 보여 준다(화면·PDF 같은 규칙). */
  function updateReadingNode(body) {
    var item = readingNodes.get(body), id = body.dataset.readingId;
    var ps = isReadingAi() ? readingProviders() : [], multi = ps.length > 1, asked = requestedIds.indexOf(id) >= 0;
    function slot(i) {
      var r = ps[i] ? reading.readers[ps[i]].state : null, a = readingAnswer(id, i);
      var pending = !!r && r.busy && !a.text && asked;
      var failed = !!r && readingFailed(ps[i], id);
      return { p: ps[i], text: a.text, source: a.source, pending: pending, failed: failed };
    }
    var slots = ps.length ? ps.map(function (p, i) { return slot(i); }) : [slot(0)];
    var one = slots[0];
    var anyAi = slots.some(function (x) { return !!(x.text || x.pending); });
    function label(x) {
      if (x.text || x.pending) return aiLabel(x.p) + ' 풀이';
      return anyAi && x.failed ? aiLabel(x.p) + ': 이 칸은 쓰지 못했어요' : '';
    }
    // 첫째 칸(기본 풀이 자리도 겸함)
    var showBasic = !one.text && !one.pending && (!multi || !anyAi);
    var text = one.pending ? '풀이를 쓰고 있어요' : one.text || (showBasic ? item.text : '');
    if (body.textContent !== text) body.textContent = text;
    body.classList.toggle('reading-pending', one.pending);
    body.classList.toggle('reading-copy', !!one.text);
    body.hidden = !text || (!!item.fallback && !one.pending && !one.text);
    if (item.notes) item.notes.hidden = !showBasic;
    if (item.fallback) item.fallback.hidden = !showBasic;
    var src = !multi ? one.source : label(one) ||
      (!anyAi && slots.some(function (x) { return x.failed; }) ? '기본 풀이' : '');
    if (item.source.textContent !== src) item.source.textContent = src;
    item.source.hidden = !src;
    // 둘째·셋째 칸
    item.alts.forEach(function (node, k) {
      var x = multi && slots[k + 1] ? slots[k + 1] : null;
      var t = !x ? '' : x.pending ? '풀이를 쓰고 있어요' : x.text;
      if (node.body.textContent !== t) node.body.textContent = t;
      node.body.hidden = !t;
      node.body.classList.toggle('reading-pending', !!x && x.pending);
      node.body.classList.toggle('reading-copy', !!x && !!x.text);
      var s = x ? label(x) : '';
      if (node.source.textContent !== s) node.source.textContent = s;
      node.source.hidden = !s;
      node.source.dataset.ai = x ? x.p : '';
      node.body.dataset.ai = x ? x.p : '';
    });
    item.source.dataset.ai = one.p || '';
    body.dataset.ai = one.p || '';
    if (body.parentNode) {
      body.parentNode.classList.toggle('reading-duo', multi && anyAi);
      body.parentNode.classList.toggle('reading-trio', multi && anyAi && ps.length > 2);
    }
  }

  function readingMessage(p) {
    var r = reading.readers[p].state;
    if (r.busy) return readingProviders().length > 1 ? '쓰는 중이에요.' : aiLabel(p) + '가 풀이를 쓰고 있어요.';
    if (r.code) {
      var msg = READING_STATUS[r.code] || READING_STATUS.SERVICE;
      // 두 AI 비교 중에는 다른 AI 답이 남아 있으니 '기본 풀이를 보여 드려요'는 빼고 짧게 말한다
      if (readingProviders().length > 1) msg = r.code === 'MISSING' ? '못 쓴 칸이 있어요.' : msg.split('. ')[0].replace(/\.?$/, '.');
      return msg;
    }
    if (r.provider) return '풀이를 다 받았어요.';
    return '';
  }

  function showReading() {
    $('result').querySelectorAll('[data-reading-id]').forEach(updateReadingNode);
    $('share-btn').disabled = reading.busy();
    var stale = $('result').classList.contains('is-stale');
    $('reading-rewrite').disabled = stale;
    var ps = readingProviders(), msgs = ps.map(readingMessage).filter(Boolean);
    var message = '새 풀이를 받으려면 다시 쓰기를 눌러요.';
    if (msgs.length) message = ps.length > 1 ? ps.map(function (p) { return aiLabel(p) + ' ' + (readingMessage(p) || '기다리는 중이에요.'); }).join(' ') : msgs[0];
    else if (stale) message = '입력이 바뀌었어요. 내 사주 보기를 눌러 주세요.';
    if (state.result && isReadingAi()) message = readingCountLines().join(' / ') + ' · ' + message;
    var status = $('reading-status');
    if (status.textContent !== message) status.textContent = message;
    status.title = ps.map(function (p) { return reading.readers[p].state.model; }).filter(Boolean).join(', ');
    shareSlot.invalidate();
  }

  function syncReadingMode() {
    var ai = isReadingAi();
    $('reading-provider-wrap').hidden = !ai;
    $('reading-toolbar').hidden = !ai;
    $('ai-card').hidden = ai;
    reading.reset();
    var res = state.result;
    if (aiPanes.length) resetAi(res, res && res.candidates[state.candidateIndex]);
  }

  function runReading() {
    var res = state.result;
    if (!res || !isReadingAi() || $('result').classList.contains('is-stale')) return;
    var ps = readingProviders();
    // 키나 모델이 없는 AI는 그 AI만 '설정 확인'으로 두고, 준비된 AI는 그대로 시작한다
    var ready = ps.filter(function (p) { return aiStore(p).getKey() && aiModelFor(p); });
    var missing = ps.filter(function (p) { return ready.indexOf(p) < 0; });
    if (missing.length) {
      doc.querySelector('input[name="ai-settings-provider"][value="' + missing[0] + '"]').checked = true;
      showSettingsFor(missing[0]);
      $('ai-settings').open = true;
    }
    if (!ready.length) { reading.reset('SETTINGS'); return; }
    var data = aiInput(res, res.candidates[state.candidateIndex]);
    data.report = report;
    data.extra.topics = extra.readings.filter(function (item) { return item.readingId; })
      .map(function (item) { return item.readingId.slice(6); });
    var ids = readingIds();
    requestedIds = ids;
    reading.reset();
    missing.forEach(function (p) { reading.readers[p].reset('SETTINGS'); });
    if (!ids.length) return;
    var messages = AI.buildReadingMessages(data, ids);   // 두 AI가 같은 계산값·같은 요청을 받는다
    ready.forEach(function (p) {
      reading.readers[p].start({ provider: p, key: aiStore(p).getKey(), model: aiModelFor(p), ids: ids, messages: messages });
    });
  }

  function initShare() {
    var m = $('share-modal');
    $('share-btn').addEventListener('click', openShare);
    m.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t.getAttribute && t.getAttribute('data-close')) { closeShare(); return; }
      var tg = t.closest && t.closest('[data-target]');
      if (tg) onShareTarget(tg.getAttribute('data-target'));
    });
    m.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeShare(); return; }
      if (ev.key !== 'Tab') return;
      var bs = modalButtons(), first = bs[0], last = bs[bs.length - 1];
      if (ev.shiftKey && doc.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && doc.activeElement === last) { ev.preventDefault(); first.focus(); }
      else if (bs.indexOf(doc.activeElement) < 0) { ev.preventDefault(); first.focus(); }
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(globalThis);
