/* analysis.js — 지침(docs/saju-guideline.txt) 기반 원국·운 분석 (순수 함수, DOM·네트워크 없음)
   채택 기준은 STANDARDS에 한 줄씩 모아 화면·PDF·AI가 같은 문구를 쓴다. 설계: .verify/guideline-design.md */
(function (root) {
  'use strict';
  var App = root.SajuApp || (root.SajuApp = {});
  var D = App.data, S = App.saju;
  var DAY = 86400000;
  function mod(a, n) { return ((a % n) + n) % n; }

  var STANDARDS = {
    time: '한국 시계(표준시 UTC+9)에 맞춰 계산했어요.',
    zi: '밤 12시에 날이 바뀌는 방식(야자시)을 썼어요.',
    term: '해와 달 기둥은 입춘과 절기 시각으로 정했어요.',
    strength: '힘의 세기는 태어난 달을 가장 크게 봤어요.',
    useful: '도움 기운은 뼈대(격국), 힘, 계절 순으로 봤어요.',
    hehua: '손잡은 글자가 기운을 바꾸는지는 달 글자로 봤어요.'
  };

  /* ---------- 표 데이터 ---------- */
  // 사령: 월지별 [천간, 일수] — 마지막 글자는 다음 절입 직전까지
  var SARYEONG = [
    [[8, 10], [9, null]],          // 子 임10→계
    [[9, 9], [7, 3], [5, null]],   // 丑 계9→신3→기
    [[4, 7], [2, 7], [0, null]],   // 寅 무7→병7→갑
    [[0, 10], [1, null]],          // 卯 갑10→을
    [[1, 9], [9, 3], [4, null]],   // 辰 을9→계3→무
    [[4, 7], [6, 7], [2, null]],   // 巳 무7→경7→병
    [[2, 10], [5, 9], [3, null]],  // 午 병10→기9→정
    [[3, 9], [1, 3], [5, null]],   // 未 정9→을3→기
    [[4, 7], [8, 7], [6, null]],   // 申 무7→임7→경
    [[6, 10], [7, null]],          // 酉 경10→신
    [[7, 9], [3, 3], [4, null]],   // 戌 신9→정3→무
    [[4, 7], [0, 7], [8, null]]    // 亥 무7→갑7→임
  ];
  var TRIADS = [[8, 0, 4], [2, 6, 10], [5, 9, 1], [11, 3, 7]];           // 신자진·인오술·사유축·해묘미
  var TRIAD_EL = [4, 1, 3, 0];
  var STAR_OF_TRIAD = { yeokma: [2, 8, 11, 5], dohwa: [9, 3, 6, 0], hwagae: [4, 10, 1, 7] };
  var DIRECTIONS = [[2, 3, 4], [5, 6, 7], [8, 9, 10], [11, 0, 1]];
  var DIRECTION_EL = [0, 1, 3, 4];
  var YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
  var GUIIN = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [3, 5], [3, 5]];
  var MUNCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
  var GEONROK = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
  var STEM_HAP_EL = [2, 3, 4, 0, 1];                                     // 갑기토 을경금 병신수 정임목 무계화
  var SIX_HAP = [[0, 1, 2], [2, 11, 0], [3, 10, 1], [4, 9, 3], [5, 8, 4], [6, 7, 2]];
  var PA = [[0, 9], [1, 4], [2, 11], [3, 6], [5, 8], [7, 10]];
  var HAE = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
  var SELF_HYEONG = [4, 6, 9, 11];
  var HYEONG3 = [[2, 5, 8], [1, 10, 7]];

  var KIND_NAME = {
    stemHap: '천간합', stemChung: '천간충', sixHap: '육합', triad: '삼합', direction: '방합',
    chung: '충', hyeong: '형', pa: '파', hae: '해'
  };
  var STAR_NAME = { yeokma: '역마', dohwa: '도화', hwagae: '화개', yangin: '양인', guiin: '천을귀인', munchang: '문창' };
  var GROUP_NAME = ['비겁', '식상', '재성', '관성', '인성'];
  var GROUP_AREA = ['협력', '표현', '돈 관리', '일과 역할', '배움'];

  /* ---------- 기본 도우미 ---------- */
  function dayEl(chart) { return D.STEM_ELEMENT[chart.day.stemIndex]; }
  function groupOf(dEl, el) { return mod(el - dEl, 5); } // 0 비겁 1 식상 2 재성 3 관성 4 인성
  function sign(dEl, el) { var g = groupOf(dEl, el); return g === 0 || g === 4 ? 1 : -1; }
  function mainEl(b) { return D.BRANCH_ELEMENT[b]; }
  function keysOf(chart) { return ['year', 'month', 'day', 'hour'].filter(function (k) { return chart[k]; }); }

  /* 사령: 절입 뒤 완료한 24시간 수로 고른다 */
  function saryeong(branch, msSinceTerm) {
    var days = Math.floor(Math.max(0, msSinceTerm) / DAY), list = SARYEONG[branch], acc = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i][1] === null || days < acc + list[i][1]) return { stemIndex: list[i][0], days: days, order: i };
      acc += list[i][1];
    }
    return { stemIndex: list[list.length - 1][0], days: days, order: list.length - 1 };
  }

  /* ---------- 오행 분포 ---------- */
  function elementTable(chart) {
    var e = S.getElements(chart), hidden = [0, 0, 0, 0, 0];
    keysOf(chart).forEach(function (k) { D.HIDDEN_STEMS[chart[k].branchIndex].forEach(function (s) { hidden[D.STEM_ELEMENT[s]]++; }); });
    var rows = e.counts.map(function (c, i) {
      var r = c / e.total;
      var status = c === 0 ? 'none' : r <= 1 / 6 ? 'low' : r >= 3 / 8 ? 'high' : 'normal';
      return { element: i, count: c, ratio: r, hidden: hidden[i], status: status };
    });
    return { total: e.total, rows: rows, counts: e.counts };
  }

  /* ---------- 강약: 득령·득지·득세 ---------- */
  function strengthParts(chart, sar) {
    var dE = dayEl(chart);
    var mSign = sign(dE, mainEl(chart.month.branchIndex));
    var sSign = sign(dE, D.STEM_ELEMENT[sar.stemIndex]);
    var ryeong = 4 * mSign + 2 * sSign;
    function rootOf(p) {
      if (!p) return 0;
      var b = p.branchIndex;
      if (mainEl(b) === dE) return 2;
      if (D.HIDDEN_STEMS[b].some(function (s) { return D.STEM_ELEMENT[s] === dE; })) return 1;
      return groupOf(dE, mainEl(b)) === 4 ? 1 : 0;
    }
    var ji = rootOf(chart.day) + rootOf(chart.hour);
    var se = 0, allies = [];
    [['year', 'stem'], ['month', 'stem'], ['hour', 'stem'], ['year', 'branch']].forEach(function (x) {
      var p = chart[x[0]];
      if (!p) return;
      var el = x[1] === 'stem' ? D.STEM_ELEMENT[p.stemIndex] : mainEl(p.branchIndex);
      var v = sign(dE, el);
      se += v;
      allies.push({ slot: x[0], part: x[1], element: el, value: v });
    });
    return {
      ryeong: ryeong, monthSign: mSign, saryeongSign: sSign,
      ryeongState: mSign > 0 && sSign > 0 ? 'gain' : mSign < 0 && sSign < 0 ? 'lose' : 'mixed',
      ji: ji, se: se, total: ryeong + ji + se, allies: allies
    };
  }
  function levelOf(n) { return n >= 4 ? 'strong' : n <= -4 ? 'weak' : 'balanced'; }

  /* 시각 모름은 가능한 시주 12개를 모두 넣어 최솟값~최댓값 */
  function getStrength(cand) {
    var chart = cand.chart, termMs = monthTermMs(cand), u = birthMs(cand);
    var sar = saryeong(chart.month.branchIndex, termMs === null || u === null ? 0 : u - termMs);
    var sarEnd = cand.ranges && termMs !== null ? saryeong(chart.month.branchIndex, lastMs(cand) - termMs) : sar;
    var variants = [];
    var hours = chart.hour ? [chart.hour] : Array.from({ length: 12 }, function (_, b) {
      return S.pillarFromStemBranch(mod(2 * (chart.day.stemIndex % 5) + b, 10), b);
    });
    [sar, sarEnd].forEach(function (sr) {
      hours.forEach(function (h) { variants.push(strengthParts(Object.assign({}, chart, { hour: h }), sr)); });
    });
    var main = chart.hour ? variants[0] : strengthParts(chart, sar);
    var min = Math.min.apply(null, variants.map(function (v) { return v.total; }));
    var max = Math.max.apply(null, variants.map(function (v) { return v.total; }));
    var lo = levelOf(min), hi = levelOf(max);
    var levels = ['weak', 'balanced', 'strong'].filter(function (lv, i) { return i >= ['weak', 'balanced', 'strong'].indexOf(lo) && i <= ['weak', 'balanced', 'strong'].indexOf(hi); });
    return {
      level: lo === hi ? lo : levelOf(Math.round((min + max) / 2)), uncertain: lo !== hi, levels: levels,
      scoreMin: min, scoreMax: max, score: chart.hour ? main.total : null,
      saryeong: sar, parts: main, season: [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][chart.month.branchIndex] // 0 봄(인묘진)… 3 겨울(해자축)
    };
  }
  function monthTermMs(c) { return c.yearMonthBasis ? c.yearMonthBasis.term.utcMs : (c.monthTermMs === undefined ? null : c.monthTermMs); }
  function birthMs(c) { return c.instantMs !== null && c.instantMs !== undefined ? c.instantMs : (c.ranges && c.ranges.length ? c.ranges[0].startMs : null); }
  function lastMs(c) { var r = c.ranges[c.ranges.length - 1]; return r.endMs - 1; }

  /* ---------- 신살 ---------- */
  function getStars(chart) {
    var ks = keysOf(chart), out = [];
    function push(id, slot, basis) {
      var hit = out.filter(function (s) { return s.id === id && s.slot === slot; })[0];
      if (hit) { if (hit.bases.indexOf(basis) < 0) hit.bases.push(basis); return; }
      out.push({ id: id, name: STAR_NAME[id], slot: slot, branchIndex: chart[slot].branchIndex, bases: [basis] });
    }
    ['year', 'day'].forEach(function (base) {
      var t = TRIADS.findIndex(function (tr) { return tr.indexOf(chart[base].branchIndex) >= 0; });
      Object.keys(STAR_OF_TRIAD).forEach(function (id) {
        ks.forEach(function (k) { if (k !== base && chart[k].branchIndex === STAR_OF_TRIAD[id][t]) push(id, k, base); });
      });
    });
    var ds = chart.day.stemIndex;
    ks.forEach(function (k) {
      var b = chart[k].branchIndex;
      if (YANGIN[ds] === b) push('yangin', k, 'dayStem');
      if (GUIIN[ds].indexOf(b) >= 0) push('guiin', k, 'dayStem');
      if (MUNCHANG[ds] === b) push('munchang', k, 'dayStem');
    });
    return out;
  }

  /* ---------- 합충형파해 ---------- */
  // members: [{scope, slot, stemIndex, branchIndex}] — 관계는 기둥 단위 글자(천간·지지)로 찾는다
  function findRelations(members, mustScope) {
    var out = [];
    function involves(list) { return !mustScope || list.some(function (m) { return m.scope === mustScope; }); }
    function add(kind, part, list, el) {
      if (!involves(list)) return;
      out.push({ kind: kind, name: KIND_NAME[kind], part: part, members: list.map(function (m) { return { scope: m.scope, slot: m.slot }; }),
        values: list.map(function (m) { return part === 'stem' ? m.stemIndex : m.branchIndex; }), element: el === undefined ? null : el });
    }
    for (var i = 0; i < members.length; i++) {
      for (var j = i + 1; j < members.length; j++) {
        var a = members[i], b = members[j];
        var sa = a.stemIndex, sb = b.stemIndex, ba = a.branchIndex, bb = b.branchIndex;
        if (mod(sa - sb, 10) === 5) add('stemHap', 'stem', [a, b], STEM_HAP_EL[Math.min(sa, sb) % 5]);
        if (Math.abs(sa - sb) === 6 && Math.min(sa, sb) <= 3) add('stemChung', 'stem', [a, b]);
        SIX_HAP.forEach(function (h) { if ((ba === h[0] && bb === h[1]) || (ba === h[1] && bb === h[0])) add('sixHap', 'branch', [a, b], h[2]); });
        if (mod(ba - bb, 12) === 6) add('chung', 'branch', [a, b]);
        if ((ba === 0 && bb === 3) || (ba === 3 && bb === 0)) add('hyeong', 'branch', [a, b]);
        if (ba === bb && SELF_HYEONG.indexOf(ba) >= 0) add('hyeong', 'branch', [a, b]);
        PA.forEach(function (h) { if ((ba === h[0] && bb === h[1]) || (ba === h[1] && bb === h[0])) add('pa', 'branch', [a, b]); });
        HAE.forEach(function (h) { if ((ba === h[0] && bb === h[1]) || (ba === h[1] && bb === h[0])) add('hae', 'branch', [a, b]); });
      }
    }
    function triples(sets, kind, els) {
      sets.forEach(function (set, si) {
        var picks = set.map(function (v) { return members.filter(function (m) { return m.branchIndex === v; }); });
        if (picks.some(function (p) { return !p.length; })) return;
        // 같은 글자가 여러 자리에 있으면 그 자리들이 모두 참여한다
        var list = [].concat.apply([], picks);
        add(kind, 'branch', list, els ? els[si] : undefined);
      });
    }
    triples(TRIADS, 'triad', TRIAD_EL);
    triples(DIRECTIONS, 'direction', DIRECTION_EL);
    triples(HYEONG3, 'hyeong');
    return out;
  }
  function natalMembers(chart) {
    return keysOf(chart).map(function (k) { return { scope: 'natal', slot: k, stemIndex: chart[k].stemIndex, branchIndex: chart[k].branchIndex }; });
  }
  function sameMember(x, y) { return x.scope === y.scope && x.slot === y.slot; }

  /* 합화: 결과 오행이 달 글자 본기와 같거나 그 생을 받고, 참여 자리에 충이 없고, 다른 합과 겹치지 않아야 한다.
     지지 합은 결과 오행 천간이 원국에 드러나야 한다 */
  function judgeHehua(rels, chart, extraStems) {
    var mEl = mainEl(chart.month.branchIndex);
    var stems = keysOf(chart).map(function (k) { return chart[k].stemIndex; }).concat(extraStems || []);
    var haps = rels.filter(function (r) { return r.element !== null; });
    haps.forEach(function (r) {
      var reasons = [];
      if (!(r.element === mEl || mod(mEl + 1, 5) === r.element)) reasons.push('season');
      var clash = rels.some(function (o) {
        return (o.kind === 'chung' || o.kind === 'stemChung') && o.part === r.part &&
          o.members.some(function (m) { return r.members.some(function (x) { return sameMember(m, x); }); });
      });
      if (clash) reasons.push('clash');
      var overlap = haps.some(function (o) {
        return o !== r && o.part === r.part && o.members.some(function (m) { return r.members.some(function (x) { return sameMember(m, x); }); });
      });
      if (overlap) reasons.push('overlap');
      if (r.part === 'branch' && !stems.some(function (s) { return D.STEM_ELEMENT[s] === r.element; })) reasons.push('noStem');
      r.state = reasons.length ? 'bound' : 'transformed';
      r.failReasons = reasons;
    });
    return rels;
  }

  /* ---------- 격국 ---------- */
  function getPattern(chart, strength, rels) {
    // 투출 순서: 본기→중기→여기 (사령표는 여기→중기→본기 순이라 뒤집는다)
    var ds = chart.day.stemIndex, mb = chart.month.branchIndex, hidden = SARYEONG[mb].map(function (x) { return x[0]; }).reverse();
    var shown = ['year', 'month', 'hour'].filter(function (k) { return chart[k]; });
    var pick = null, from = null;
    for (var i = 0; i < hidden.length && pick === null; i++) {
      var slot = shown.filter(function (k) { return chart[k].stemIndex === hidden[i]; })[0];
      if (slot) { pick = hidden[i]; from = slot; }
    }
    var transparent = pick !== null;
    if (!transparent) pick = hidden[0];
    var god = S.getTenGod(ds, pick);
    var name, kind;
    if (god.index <= 1) {
      kind = 'bigyeop';
      var sameMain = mainEl(mb) === D.STEM_ELEMENT[ds];
      name = YANGIN[ds] === mb && sameMain ? '양인격' : GEONROK[ds] === mb && sameMain ? '건록격' : '비겁 구조';
    } else { kind = 'normal'; name = god.name + '격'; }
    var broken = [];
    if (rels.some(function (r) { return r.kind === 'chung' && r.members.some(function (m) { return m.slot === 'month'; }); })) broken.push('monthChung');
    if (from) {
      if (rels.some(function (r) { return r.kind === 'stemChung' && r.members.some(function (m) { return m.slot === from; }); })) broken.push('stemChung');
      if (rels.some(function (r) { return r.kind === 'stemHap' && r.state === 'bound' && r.members.some(function (m) { return m.slot === from; }); })) broken.push('hapGeo');
    }
    var gods = shown.map(function (k) { return S.getTenGod(ds, chart[k].stemIndex).index; });
    if (gods.indexOf(3) >= 0 && gods.indexOf(7) >= 0) broken.push('sanggwanGyeongwan');

    /* 특수격(보수적): 종격·화격. 시각 모름은 확정하지 않는다 */
    var dE = dayEl(chart), special = null, specialNote;
    var allHidden = [];
    keysOf(chart).forEach(function (k) { D.HIDDEN_STEMS[chart[k].branchIndex].forEach(function (s) { allHidden.push(s); }); });
    var surface = [];
    keysOf(chart).forEach(function (k) { if (k !== 'day') surface.push(D.STEM_ELEMENT[chart[k].stemIndex]); surface.push(mainEl(chart[k].branchIndex)); });
    var groupCount = [0, 0, 0, 0, 0];
    surface.forEach(function (el) { groupCount[groupOf(dE, el)]++; });
    var noRoot = !allHidden.some(function (s) { var g = groupOf(dE, D.STEM_ELEMENT[s]); return g === 0 || g === 4; });
    var domGroup = [1, 2, 3].filter(function (g) { return groupCount[g] * 2 >= surface.length; })[0];
    var hwa = rels.filter(function (r) {
      return r.kind === 'stemHap' && r.state === 'transformed' && r.members.some(function (m) { return m.slot === 'day'; }) &&
        r.element === mainEl(mb) && !allHidden.some(function (s) { return D.STEM_ELEMENT[s] === dE; });
    })[0];
    if (!chart.hour) specialNote = 'untimed';
    else if (hwa) special = { id: 'hwa', name: '화격', element: hwa.element };
    else if (strength.scoreMax <= -8 && noRoot && domGroup !== undefined) special = { id: 'jong', name: '종격', group: domGroup, element: mod(dE + domGroup, 5) };
    else specialNote = strength.scoreMax > -8 ? 'notWeakEnough' : !noRoot ? 'hasRoot' : 'noDominant';
    return { name: name, kind: kind, stemIndex: pick, tenGod: god, transparent: transparent, fromSlot: from,
      broken: broken, ok: broken.length === 0, special: special, specialNote: specialNote || null };
  }

  /* ---------- 용신·희신·기신·구신·조후 ---------- */
  function usefulFor(level, chart, elements, pattern, sar) {
    var dE = dayEl(chart);
    var groups = level === 'strong' ? [1, 2, 3] : level === 'weak' ? [4, 0] : null;
    var list;
    if (groups) list = groups.map(function (g) { return mod(dE + g, 5); });
    else {
      var sarEl = D.STEM_ELEMENT[sar.stemIndex];
      list = [0, 1, 2, 3, 4].sort(function (a, b) {
        return elements.counts[a] - elements.counts[b] || (b === sarEl) - (a === sarEl) || a - b;
      });
    }
    var reasons = [];
    if (pattern.ok && !pattern.special) {
      var tg = pattern.tenGod.index, want = null;
      if (pattern.kind === 'bigyeop') want = 3;
      else if (tg === 6 || tg === 7) want = 4;
      else if (tg === 4 || tg === 5) want = 1;
      else if (tg === 2 || tg === 3) want = 2;
      else if (tg === 8 || tg === 9) want = 3;
      var wEl = want === null ? null : mod(dE + want, 5);
      if (wEl !== null && list.indexOf(wEl) > 0) { list.splice(list.indexOf(wEl), 1); list.unshift(wEl); reasons.push('pattern'); }
      else if (wEl !== null && list[0] === wEl) reasons.push('pattern');
    }
    var climate = null, mb = chart.month.branchIndex;
    var need = [11, 0, 1].indexOf(mb) >= 0 ? [1, 0] : [5, 6, 7].indexOf(mb) >= 0 ? [4, 3] : null;
    if (need) {
      var lack = need.filter(function (el) { return elements.counts[el] / elements.total <= 1 / 8; })[0];
      if (lack !== undefined) {
        climate = { element: lack, season: need[0] === 1 ? 'cold' : 'hot', applied: false };
        if (!pattern.special && list.indexOf(lack) >= 0) {
          list.splice(list.indexOf(lack), 1); list.unshift(lack); climate.applied = true; reasons.push('climate');
        }
      }
    }
    if (pattern.special) { list = [pattern.special.element].concat(list.filter(function (x) { return x !== pattern.special.element; })); reasons = ['special']; }
    var p = list[0];
    var avoid = mod(p + 3, 5), assistAvoid = mod(avoid + 4, 5);
    var alt = list.slice(1).filter(function (x) { return x !== avoid && x !== assistAvoid; })[0];
    return {
      level: level, primary: p, alternate: alt === undefined ? null : alt,
      joy: mod(p + 4, 5), avoid: avoid, assistAvoid: assistAvoid,
      climate: climate, reasons: reasons, group: groupOf(dE, p)
    };
  }
  function getUseful(chart, elements, pattern, strength) {
    var main = usefulFor(strength.level, chart, elements, pattern, strength.saryeong);
    if (strength.uncertain) main.conditional = strength.levels.map(function (lv) { return usefulFor(lv, chart, elements, pattern, strength.saryeong); });
    return main;
  }

  /* ---------- 원국 종합 ---------- */
  function analyzeNatal(cand) {
    var chart = cand.chart;
    var elements = elementTable(chart);
    var strength = getStrength(cand);
    var rels = judgeHehua(findRelations(natalMembers(chart)), chart);
    var stars = getStars(chart);
    var pattern = getPattern(chart, strength, rels);
    var useful = getUseful(chart, elements, pattern, strength);
    var groupCount = [0, 0, 0, 0, 0];
    (cand.relations ? cand.relations.counts : []).forEach(function (n, i) { groupCount[Math.floor(i / 2)] += n; });
    return { elements: elements, strength: strength, relations: rels, stars: stars, pattern: pattern, useful: useful, groupCount: groupCount };
  }

  /* ---------- 운 점수 ---------- */
  function elScore(useful, el) {
    if (el === useful.primary) return 2;
    if (el === useful.joy) return 1;
    if (el === useful.avoid) return -2;
    if (el === useful.assistAvoid) return -1;
    return 0;
  }
  function fit(useful, el) { var s = elScore(useful, el); return s > 0 ? 'good' : s < 0 ? 'bad' : 'neutral'; }
  function pillarScore(useful, p) { return elScore(useful, D.STEM_ELEMENT[p.stemIndex]) + elScore(useful, mainEl(p.branchIndex)); }
  function symbolOf(n) { return n >= 2 ? 'up' : n <= -2 ? 'down' : 'flat'; }
  function relAdjust(rels) {
    var n = 0;
    rels.forEach(function (r) {
      if (r.element !== null && r.state === 'transformed') n += 1;
      if (r.kind === 'chung' || r.kind === 'stemChung' || r.kind === 'hyeong') n -= 1;
    });
    return Math.max(-2, Math.min(2, n));
  }

  /* 전체 관계를 먼저 판정(충·경합·투출)한 뒤 주체가 참여한 관계만 남긴다 */
  function relationsWith(members, scope, chart, stemsExtra) {
    return judgeHehua(findRelations(members), chart, stemsExtra).filter(function (r) {
      return r.members.some(function (m) { return m.scope === scope; });
    });
  }

  /* 대운은 양력 생일(출생 연도 + 시작 만 나이)에 바뀐다. dateKey = 연*10000+월*100+일
     status: untimed(시각 모름) · before(첫 대운 전) · after(계산 범위 밖) · ok */
  function decadeOn(cand, birth, dateKey) {
    var dw = cand.daewoon;
    if (!dw || dw.startAge === null) return { status: 'untimed' };
    var bKey = birth.month * 100 + birth.day;
    for (var i = 0; i < dw.items.length; i++) {
      var y0 = birth.year + dw.items[i].startAge;
      var from = y0 * 10000 + bKey, to = (y0 + 10) * 10000 + bKey;
      if (dateKey >= from && dateKey < to) return { status: 'ok', item: dw.items[i], index: i, startYear: y0, startKey: from };
    }
    var first = (birth.year + dw.items[0].startAge) * 10000 + bKey;
    return { status: dateKey < birth.year * 10000 + bKey ? 'unborn' : dateKey < first ? 'before' : 'after',
      firstYear: birth.year + dw.items[0].startAge };
  }
  function keyOf(t) { return t.year * 10000 + t.month * 100 + t.day; }
  function dayNo(k) { return Date.UTC(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100) / 86400000; }
  /* 기간 [fromKey, toKey) 동안 더 오래 머문 대운을 고른다. 중간에 바뀌면 changed=true */
  /* 대운이 바뀌는 날(각 대운 시작 생일) — 출생과 마지막 대운의 끝은 넣지 않는다 */
  function switchKeys(cand, birth) {
    var dw = cand.daewoon;
    if (!dw || dw.startAge === null || !dw.items.length) return [];
    var bKey = birth.month * 100 + birth.day;
    var ks = dw.items.map(function (it) { return (birth.year + it.startAge) * 10000 + bKey; });
    return ks; // 마지막 대운이 끝나는 날은 다음 대운이 없으므로 전환이 아니다
  }
  function decadeSpan(cand, birth, fromKey, toKey) {
    var a = decadeOn(cand, birth, fromKey), b = decadeOn(cand, birth, toKey - 1);
    var hit = switchKeys(cand, birth).filter(function (k) { return k >= fromKey && k < toKey; })[0];
    if (a.status === b.status && a.index === b.index) return { info: a, changed: hit !== undefined, switchKey: hit };
    var bKey = birth.month * 100 + birth.day;
    var sw = b.status === 'ok' ? b.startKey : a.status === 'ok' ? (a.startYear + 10) * 10000 + bKey
      : b.status === 'before' ? birth.year * 10000 + bKey : fromKey;
    var pick = dayNo(sw) - dayNo(fromKey) >= dayNo(toKey) - dayNo(sw) ? a : b;
    return { info: pick, changed: hit !== undefined, switchKey: sw };
  }
  function decadeAt(cand, birth, year) {
    var d = decadeOn(cand, birth, year * 10000 + 204);
    return d.status === 'ok' ? d : null;
  }

  /* birth: 출생 양력 날짜 {year, month, day} */
  function analyzeFortune(cand, natal, fortune, birth) {
    var chart = cand.chart, useful = natal.useful, ds = chart.day.stemIndex;
    var yp = fortune.pillar;
    var startInfo = decadeOn(cand, birth, keyOf(fortune.months[0].term));
    var ySpan = decadeSpan(cand, birth, keyOf(fortune.months[0].term), keyOf(fortune.months[11].endTerm));
    var dec = ySpan.info.status === 'ok' ? ySpan.info : null;
    function monthSpan(m) { return decadeSpan(cand, birth, keyOf(m.term), keyOf(m.endTerm)); }
    var base = natalMembers(chart);
    var yMember = { scope: 'year', slot: 'year', stemIndex: yp.stemIndex, branchIndex: yp.branchIndex };
    var dMember = dec ? { scope: 'decade', slot: 'decade', stemIndex: dec.item.pillar.stemIndex, branchIndex: dec.item.pillar.branchIndex } : null;
    var stemsExtra = [yp.stemIndex].concat(dMember ? [dMember.stemIndex] : []);
    var yRels = relationsWith(base.concat(dMember ? [dMember] : [], [yMember]), 'year', chart, stemsExtra);
    var perPillar = keysOf(chart).map(function (k) {
      return { slot: k, relations: yRels.filter(function (r) { return r.members.some(function (m) { return m.scope === 'natal' && m.slot === k; }); }) };
    });
    var yScore = pillarScore(useful, yp) + relAdjust(yRels);
    var annual = {
      year: fortune.year, pillar: yp, stemGod: S.getTenGod(ds, yp.stemIndex), branchGod: S.getTenGod(ds, D.HIDDEN_STEMS[yp.branchIndex][0]),
      stemFit: fit(useful, D.STEM_ELEMENT[yp.stemIndex]), branchFit: fit(useful, mainEl(yp.branchIndex)),
      relations: yRels, perPillar: perPillar,
      decadeRelations: yRels.filter(function (r) { return r.members.some(function (m) { return m.scope === 'decade'; }); }),
      score: yScore, symbol: symbolOf(yScore)
    };
    var months = fortune.months.map(function (m, i) {
      var mp = m.pillar;
      var mm = { scope: 'month', slot: 'month', stemIndex: mp.stemIndex, branchIndex: mp.branchIndex };
      var mSpan = monthSpan(m), md = mSpan.info.status === 'ok' ? mSpan.info : null;
      var mdMember = md ? { scope: 'decade', slot: 'decade', stemIndex: md.item.pillar.stemIndex, branchIndex: md.item.pillar.branchIndex } : null;
      var rels = relationsWith(base.concat(mdMember ? [mdMember] : [], [yMember, mm]), 'month', chart,
        [yp.stemIndex, mp.stemIndex].concat(mdMember ? [mdMember.stemIndex] : []));
      var score = pillarScore(useful, mp) + relAdjust(rels);
      var sg = S.getTenGod(ds, mp.stemIndex), bg = S.getTenGod(ds, D.HIDDEN_STEMS[mp.branchIndex][0]);
      var weakened = rels.filter(function (r) { return r.kind === 'chung' && r.members.some(function (x) { return x.scope === 'natal'; }); })
        .map(function (r) { var nm = r.members.filter(function (x) { return x.scope === 'natal'; })[0]; return { slot: nm.slot, god: S.getTenGod(ds, D.HIDDEN_STEMS[chart[nm.slot].branchIndex][0]) }; });
      var group = Math.floor(sg.index / 2);
      return {
        index: i, pillar: mp, term: m.term, endTerm: m.endTerm, stemGod: sg, branchGod: bg, decade: md ? md.item : null, decadeChange: mSpan.changed,
        stemFit: fit(useful, D.STEM_ELEMENT[mp.stemIndex]), branchFit: fit(useful, mainEl(mp.branchIndex)),
        relations: rels, strengthened: [sg, bg], weakened: weakened, group: group, area: GROUP_AREA[group],
        score: score, symbol: symbolOf(score)
      };
    });
    function half(list) {
      var c = { up: 0, flat: 0, down: 0 };
      list.forEach(function (m) { c[m.symbol]++; });
      return { counts: c, score: list.reduce(function (a, m) { return a + m.score; }, 0) };
    }
    var best = null, caution = null;
    months.forEach(function (m) {
      if (m.symbol === 'up' && (!best || m.score > best.score)) best = m;
      if (m.symbol === 'down' && (!caution || m.score < caution.score)) caution = m;
    });
    var next = dec && dec.index + 1 < cand.daewoon.items.length ? cand.daewoon.items[dec.index + 1] : null;
    var changes = ySpan.changed;
    var ks = switchKeys(cand, birth), yFrom = keyOf(fortune.months[0].term), yTo = keyOf(fortune.months[11].endTerm);
    var firstStarts = ks.length > 0 && ks[0] >= yFrom && ks[0] < yTo;
    return {
      firstDecadeStartsThisYear: firstStarts, firstDecadeAge: ks.length ? cand.daewoon.items[0].startAge : null,
      decadeStatus: ySpan.info.status, decadeChangesThisYear: !!changes, firstDecadeYear: ySpan.info.firstYear || startInfo.firstYear || null,
      annual: annual, months: months, halves: [half(months.slice(0, 6)), half(months.slice(6))],
      best: best, caution: caution,
      decade: dec ? { item: dec.item, startYear: dec.startYear, changesThisYear: !!changes,
        score: pillarScore(useful, dec.item.pillar), symbol: symbolOf(pillarScore(useful, dec.item.pillar)) } : null,
      nextDecade: next ? { item: next, startYear: birth.year + next.startAge, score: pillarScore(useful, next.pillar), symbol: symbolOf(pillarScore(useful, next.pillar)) } : null
    };
  }

  App.analysis = Object.freeze({
    STANDARDS: STANDARDS, KIND_NAME: KIND_NAME, STAR_NAME: STAR_NAME, GROUP_NAME: GROUP_NAME, GROUP_AREA: GROUP_AREA,
    saryeong: saryeong, elementTable: elementTable, getStrength: getStrength, strengthParts: strengthParts, levelOf: levelOf,
    getStars: getStars, findRelations: findRelations, judgeHehua: judgeHehua, natalMembers: natalMembers,
    getPattern: getPattern, getUseful: getUseful, analyzeNatal: analyzeNatal, analyzeFortune: analyzeFortune,
    elScore: elScore, pillarScore: pillarScore, symbolOf: symbolOf, relAdjust: relAdjust, decadeAt: decadeAt, decadeOn: decadeOn, groupOf: groupOf, relationsWith: relationsWith
  });
})(globalThis);
