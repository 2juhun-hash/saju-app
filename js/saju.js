/* saju.js — 사주 원국·오행·십신·대운 계산과 계산 흐름 연결 (DOM·기기 시각·네트워크 비의존) */
(function (root) {
  'use strict';
  var App = root.SajuApp || (root.SajuApp = {});
  var D = App.data;
  var DAY = 86400000;

  function mod(a, n) { return ((a % n) + n) % n; }
  function ok(value) { return { ok: true, value: value }; }
  function err(code, field, details) {
    var e = { ok: false, code: code };
    if (field) e.field = field;
    if (details) e.details = details;
    return e;
  }
  function isInt(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }

  function pillar(cycleIndex) {
    var i = mod(cycleIndex, 60);
    return { cycleIndex: i, stemIndex: i % 10, branchIndex: i % 12 };
  }
  function pillarFromStemBranch(s, b) { return pillar(6 * s - 5 * b); }
  function pillarText(p) { return p ? D.STEMS[p.stemIndex] + D.BRANCHES[p.branchIndex] : ''; }

  /* ---------- 연·월주 ---------- */
  // 월간은 연간 기준(오호둔): m = 0(寅월)~11(丑월)
  function monthPillar(yearStem, m) {
    return pillarFromStemBranch(mod(2 * (yearStem % 5 + 1) + m, 10), mod(2 + m, 12));
  }
  function getYearMonth(u, terms) {
    var lastLichun = null, last = null, next = null;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i];
      if (t.utcMs <= u) {
        if (!last || t.utcMs > last.utcMs) last = t;
        if (t.monthIndex === 0 && (!lastLichun || t.utcMs > lastLichun.utcMs)) lastLichun = t;
      } else if (!next || t.utcMs < next.utcMs) next = t;
    }
    if (!last || !lastLichun) { var e = new Error('DEPENDENCY_ERROR: terms do not cover instant'); e.code = 'DEPENDENCY_ERROR'; throw e; }
    var year = pillar(lastLichun.sourceYear - 4);
    var m = last.monthIndex, g = year.stemIndex;
    var month = monthPillar(g, m);
    return { year: year, month: month, lichun: lastLichun, term: last, nextTerm: next };
  }

  /* ---------- 일·시주 ---------- */
  function gregorianToJdn(date) {
    var t = new Date(0);
    t.setUTCFullYear(date.year, date.month - 1, date.day);
    t.setUTCHours(0, 0, 0, 0);
    return Math.floor(t.getTime() / DAY) + 2440588;
  }
  function addDays(date, n) {
    var t = new Date(0);
    t.setUTCFullYear(date.year, date.month - 1, date.day + n);
    return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
  }

  function getDayHour(clock, ziMode) {
    var date = { year: clock.year, month: clock.month, day: clock.day };
    if (ziMode !== 'sameDay' && clock.hour >= 23) date = addDays(date, 1);
    var day = pillar(gregorianToJdn(date) + 49);
    var hb = Math.floor((clock.hour + 1) / 2) % 12;
    var hour = pillarFromStemBranch(mod(2 * (day.stemIndex % 5) + hb, 10), hb);
    return { day: day, hour: hour, pillarDate: date };
  }

  /* ---------- 오행·십신 ---------- */
  function elementRelation(from, to) {
    if (from === to) return 'same';
    if (mod(from + 1, 5) === to) return 'generate';
    if (mod(from + 2, 5) === to) return 'control';
    if (mod(to + 2, 5) === from) return 'controlled';
    return 'generated';
  }
  var GOD_GROUPS = ['same', 'generate', 'control', 'controlled', 'generated'];

  function pillarsOf(chart) {
    var list = [['year', chart.year], ['month', chart.month], ['day', chart.day]];
    if (chart.hour) list.push(['hour', chart.hour]);
    return list;
  }

  function getElements(chart) {
    var counts = [0, 0, 0, 0, 0];
    var ps = pillarsOf(chart);
    ps.forEach(function (p) {
      counts[D.STEM_ELEMENT[p[1].stemIndex]]++;
      counts[D.BRANCH_ELEMENT[p[1].branchIndex]]++;
    });
    var total = ps.length * 2;
    return { counts: counts, total: total, ratios: counts.map(function (c) { return c / total; }) };
  }

  function getTenGod(dayStem, targetStem) {
    var ed = D.STEM_ELEMENT[dayStem], et = D.STEM_ELEMENT[targetStem];
    var rel = GOD_GROUPS.indexOf(elementRelation(ed, et));
    var index = 2 * rel + ((dayStem % 2) === (targetStem % 2) ? 0 : 1);
    return { index: index, name: D.TEN_GODS[index] };
  }

  function getRelations(chart) {
    var ds = chart.day.stemIndex;
    var counts = new Array(10).fill(0);
    var pillars = {};
    pillarsOf(chart).forEach(function (p) {
      var key = p[0], pl = p[1];
      var stemGod = key === 'day' ? null : getTenGod(ds, pl.stemIndex);
      var hidden = D.HIDDEN_STEMS[pl.branchIndex].map(function (s) { return { stemIndex: s, tenGod: getTenGod(ds, s) }; });
      var branchGod = hidden[0].tenGod;
      if (stemGod) counts[stemGod.index]++;
      counts[branchGod.index]++;
      pillars[key] = { stemGod: stemGod, branchGod: branchGod, hidden: hidden };
    });
    var max = Math.max.apply(null, counts);
    var top = [];
    counts.forEach(function (c, i) { if (c === max && c > 0) top.push({ index: i, name: D.TEN_GODS[i], count: c }); });
    return { pillars: pillars, counts: counts, top: top };
  }

  /* ---------- 대운 ---------- */
  function startAgeFromDays(n) { return Math.floor(n / 3) + (n % 3 === 2 ? 1 : 0); }

  function getDaewoon(year, month, sex, u, terms) {
    var yang = year.stemIndex % 2 === 0;
    var forward = (yang && sex === 'male') || (!yang && sex === 'female');
    var s = forward ? 1 : -1;
    var target = null, days = null, age = null;
    if (u !== null && u !== undefined) {
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i];
        if (forward && t.utcMs >= u && (!target || t.utcMs < target.utcMs)) target = t;
        if (!forward && t.utcMs <= u && (!target || t.utcMs > target.utcMs)) target = t;
      }
      if (!target) { var e = new Error('DEPENDENCY_ERROR: no term for daewoon'); e.code = 'DEPENDENCY_ERROR'; throw e; }
      var diff = Math.abs(target.utcMs - u);
      days = Math.floor(diff / DAY);
      age = diff === 0 ? 0 : startAgeFromDays(days);
    }
    var items = [];
    for (var k = 1; k <= 10; k++) {
      var p = pillar(month.cycleIndex + s * k);
      var sa = age === null ? null : age + 10 * (k - 1);
      items.push({
        k: k, pillar: p,
        startAge: sa, endAge: sa === null ? null : sa + 9,
        // 한국식 나이 = 전환 연도 − 출생 연도 + 1 = 만 나이 + 1
        startKoreanAge: sa === null ? null : sa + 1, endKoreanAge: sa === null ? null : sa + 10
      });
    }
    return {
      roundingRule: '3일=1년, 남은 하루는 버리고 이틀은 1년으로 올림',
      exactDays: target ? Math.abs(target.utcMs - u) / DAY : null,
      forward: forward, direction: s, targetTerm: target,
      diffMs: target ? Math.abs(target.utcMs - u) : null, days: days, startAge: age, items: items
    };
  }

  /* ---------- 입력 검증 ---------- */
  function validatePlace(place, settings, cal) {
    if (!place || (place.kind !== 'kr' && place.kind !== 'foreign')) return err('INVALID_PLACE', 'place');
    if (!cal.isValidZone(place.zone)) return err('INVALID_ZONE', 'zone');
    if (settings.longitudeCorrection) {
      var lon = place.longitudeDeg;
      if (typeof lon !== 'number' || !isFinite(lon) || lon < -180 || lon > 180) return err('INVALID_LONGITUDE', 'longitude');
    }
    return null;
  }
  function validateClock(t) {
    if (!t) return null;
    var sec = t.second === undefined ? 0 : t.second;
    if (!isInt(t.hour) || !isInt(t.minute) || !isInt(sec) || t.hour < 0 || t.hour > 23 ||
      t.minute < 0 || t.minute > 59 || sec < 0 || sec > 59) return err('INVALID_TIME', 'time');
    return null;
  }

  /* 지침 기본값: 야자시(자정에 일주 변경), 경도 보정 끔, 한국 출생은 UTC+9 환산 */
  function normalizeSettings(s) {
    s = s || {};
    var lon = s.longitudeCorrection === true;
    return {
      ziMode: s.ziMode === 'nextDay' ? 'nextDay' : 'sameDay',
      longitudeCorrection: lon,
      equationOfTime: lon && !!s.equationOfTime,
      kstStandard: s.kstStandard !== false
    };
  }

  /* 시진 경계(홀수 정시) ±30분이면 경계 반대편 시주를 대안으로 낸다 */
  var HALF_HOUR = 1800000;
  function getHourBoundary(applied, ziMode) {
    var w = applied.wallMs, H = 3600000;
    var near = (2 * Math.round((w / H - 1) / 2) + 1) * H; // 가장 가까운 홀수 정시
    var delta = w - near;
    if (Math.abs(delta) > HALF_HOUR) return null;
    var other = delta >= 0 ? near - 1 : near;
    var cal = App.calendar;
    var alt = getDayHour(cal.fieldsOf(other), ziMode);
    return { deltaMs: delta, boundaryClock: cal.fieldsOf(near), alternate: { day: alt.day, hour: alt.hour, pillarDate: alt.pillarDate } };
  }

  /* 절입 ±24시간 이내 출생: 직전·직후 연월주와 채택 쪽 */
  function getTermComparisons(u, terms) {
    return terms.filter(function (t) { return Math.abs(u - t.utcMs) <= DAY; }).map(function (t) {
      var before = getYearMonth(t.utcMs - 1, terms), after = getYearMonth(t.utcMs, terms);
      return {
        term: t, deltaMs: u - t.utcMs,
        before: { year: before.year, month: before.month }, after: { year: after.year, month: after.month },
        adopted: u >= t.utcMs ? 'after' : 'before'
      };
    });
  }

  /* 일주 독립 검산: 2000-01-01 = 戊午(54) 기준 날짜 차이 */
  function verifyDayPillar(date, day) {
    var diff = Math.round((Date.UTC(date.year, date.month - 1, date.day) - Date.UTC(2000, 0, 1)) / DAY);
    if (date.year < 100) { var t = new Date(0); t.setUTCFullYear(date.year, date.month - 1, date.day); diff = Math.round((t.getTime() - Date.UTC(2000, 0, 1)) / DAY); }
    var idx = mod(54 + diff, 60);
    return { ok: idx === day.cycleIndex, cycleIndex: idx };
  }

  function buildCandidate(chart, sex, u, terms) {
    var elements = getElements(chart);
    var relations = getRelations(chart);
    var daewoon = getDaewoon(chart.year, chart.month, sex, u, terms);
    return { chart: chart, elements: elements, relations: relations, daewoon: daewoon };
  }

  function monthTermOf(terms, u) { return getYearMonth(u, terms).term.utcMs; }

  /* ---------- 계산 흐름 ---------- */
  function calculateBirth(input, settingsIn, cal) {
    try {
      return calculateBirthInner(input, settingsIn, cal);
    } catch (e) {
      if (e && e.code === 'DEPENDENCY_ERROR') return err('DEPENDENCY_ERROR', null, { message: e.message });
      throw e;
    }
  }

  function calculateBirthInner(input, settingsIn, cal) {
    var settings = normalizeSettings(settingsIn);
    var sd = cal.toSolarDate(input);
    if (!sd.ok) return sd;
    var solarDate = sd.value;
    if (input.sex !== 'male' && input.sex !== 'female') return err('INVALID_SEX', 'sex');
    var bad = validatePlace(input.place, settings, cal) || validateClock(input.time);
    if (bad) return bad;
    var place = input.place;
    if (place.zone === D.KR_ZONE && solarDate.year < 1989 && !cal.checkSeoulHistory()) return err('TZ_DATA_UNAVAILABLE', 'zone');

    var base = { inputDate: input.date, calendar: input.calendar, leap: !!input.leap, solarDate: solarDate, place: place, sex: input.sex, settings: settings };

    if (input.time) {
      var time = { hour: input.time.hour, minute: input.time.minute, second: input.time.second || 0 };
      var r = cal.resolveWallTime(solarDate, time, place.zone);
      if (!r.ok) return r;
      var cands = r.value;
      if (cands.length === 0) {
        // 날짜 자체가 달력에서 건너뛴 경우(예: Apia 2011-12-30)는 시각 공백과 구분
        var dv = cal.localDateIntervals(solarDate, place.zone);
        if (dv.ok && dv.value.length === 0) return err('DATE_SKIPPED', 'date');
        return err('TIME_GAP', 'time');
      }
      var chosen = cands[0];
      if (cands.length > 1) {
        var pick = cands.filter(function (c) { return c.utcMs === input.instantChoice; })[0];
        if (!pick) return err('TIME_AMBIGUOUS', 'time', { candidates: cands });
        chosen = pick;
      }
      var u = chosen.utcMs;
      var terms = cal.termsAround(u);
      var ym = getYearMonth(u, terms);
      var applied = cal.getAppliedClock(u, place, settings, chosen.offsetSec);
      var dh = getDayHour(applied.clock, settings.ziMode);
      var chart = { year: ym.year, month: ym.month, day: dh.day, hour: dh.hour };
      var cand = buildCandidate(chart, input.sex, u, terms);
      cand.instantMs = u;
      cand.applied = applied;
      cand.pillarDate = dh.pillarDate;
      cand.yearMonthBasis = { lichun: ym.lichun, term: ym.term, nextTerm: ym.nextTerm };
      cand.hourBoundary = getHourBoundary(applied, settings.ziMode);
      cand.termComparisons = getTermComparisons(u, terms);
      cand.verification = verifyDayPillar(dh.pillarDate, dh.day);
      cand.ambiguousCandidates = cands.length > 1 ? cands : null;
      base.kind = 'timed';
      base.candidates = [cand];
      return ok(base);
    }

    /* 시각 모름: 가능 구간을 절입·일주 경계로 분할 */
    var iv = cal.localDateIntervals(solarDate, place.zone);
    if (!iv.ok) return iv;
    if (iv.value.length === 0) return err('DATE_SKIPPED', 'date');
    var pieces = [];
    iv.value.forEach(function (interval) {
      var a = interval.startMs, b = interval.endMs, O = interval.offsetSec;
      var appliedAt = function (x) { return cal.getAppliedClock(x, place, settings, O).wallMs; };
      var cuts = [a, b];
      var terms = cal.termsAround(a);
      terms.forEach(function (t) { if (t.utcMs > a && t.utcMs < b) cuts.push(t.utcMs); });
      var A0 = appliedAt(a), A1 = appliedAt(b - 1);
      var bh = settings.ziMode === 'sameDay' ? 0 : 23;
      for (var dd = Math.floor(A0 / DAY) - 1; dd <= Math.floor(A1 / DAY) + 1; dd++) {
        var T = dd * DAY + bh * 3600000;
        if (A0 < T && T <= A1) {
          var lo = a, hi = b - 1; // applied(lo) < T <= applied(hi)
          while (hi - lo > 1) {
            var mid = lo + Math.floor((hi - lo) / 2);
            if (appliedAt(mid) >= T) hi = mid; else lo = mid;
          }
          cuts.push(hi);
        }
      }
      cuts = cuts.filter(function (v, i, arr) { return arr.indexOf(v) === i; }).sort(function (x, y) { return x - y; });
      for (var i = 0; i < cuts.length - 1; i++) {
        var p = cuts[i], q = cuts[i + 1];
        var tm = cal.termsAround(p);
        var ym = getYearMonth(p, tm);
        var ap = cal.getAppliedClock(p, place, settings, O);
        var dh = getDayHour(ap.clock, settings.ziMode);
        pieces.push({ startMs: p, endMs: q, offsetSec: O, year: ym.year, month: ym.month, day: dh.day, pillarDate: dh.pillarDate, terms: tm });
      }
    });
    var groups = [];
    pieces.forEach(function (pc) {
      var key = pc.year.cycleIndex + '-' + pc.month.cycleIndex + '-' + pc.day.cycleIndex;
      var g = groups.filter(function (x) { return x.key === key; })[0];
      var range = {
        startMs: pc.startMs, endMs: pc.endMs, offsetSec: pc.offsetSec,
        localStart: cal.fieldsOf(pc.startMs + pc.offsetSec * 1000), localEnd: cal.fieldsOf(pc.endMs + pc.offsetSec * 1000)
      };
      if (g) {
        var last = g.ranges[g.ranges.length - 1];
        // 같은 오프셋으로 이어지는 구간은 하나로 합침
        if (last && last.endMs === range.startMs && last.offsetSec === range.offsetSec) { last.endMs = range.endMs; last.localEnd = range.localEnd; }
        else g.ranges.push(range);
        return;
      }
      var chart = { year: pc.year, month: pc.month, day: pc.day, hour: null };
      var cand = buildCandidate(chart, input.sex, null, pc.terms);
      cand.key = key; cand.ranges = [range]; cand.instantMs = null; cand.applied = null; cand.pillarDate = pc.pillarDate;
      cand.monthTermMs = monthTermOf(pc.terms, pc.startMs); cand.hourBoundary = null; cand.termComparisons = [];
      cand.verification = verifyDayPillar(pc.pillarDate, pc.day);
      groups.push(cand);
    });
    base.kind = 'untimed';
    base.intervals = iv.value;
    base.candidates = groups;
    return ok(base);
  }

  /* ---------- 세운·월운 ---------- */
  function relationOf(a, b) {
    if (a === b) return 'same';
    if (mod(a + 6, 12) === b) return 'chung';   // 子午·丑未·寅申·卯酉·辰戌·巳亥
    if ((a + b) % 12 === 1) return 'hap';       // 子丑·寅亥·卯戌·辰酉·巳申·午未
    return null;
  }

  /* ---------- 더 보고 싶은 운세 ---------- */
  function compareCompatibility(self, partner) {
    function fills(receiver, giver) {
      return receiver.elements.counts.reduce(function (list, count, i) {
        if (count <= 1 && giver.elements.counts[i] > count) list.push(i);
        return list;
      }, []);
    }
    var a = self.chart, b = partner.chart;
    var ay = a.year.branchIndex, by = b.year.branchIndex;
    var yearRelation = relationOf(ay, by);
    // 申子辰·巳酉丑·寅午戌·亥卯未: 두 띠가 같은 묶음의 서로 다른 글자인지 비교
    if (ay !== by && ay % 4 === by % 4) yearRelation = 'samhap';
    return {
      dayMasterRelation: elementRelation(D.STEM_ELEMENT[a.day.stemIndex], D.STEM_ELEMENT[b.day.stemIndex]),
      fillsSelf: fills(self, partner),
      fillsPartner: fills(partner, self),
      dayBranchRelation: relationOf(a.day.branchIndex, b.day.branchIndex),
      yearBranchRelation: yearRelation
    };
  }

  function pillarGods(dayStem, p) {
    return { stemGod: getTenGod(dayStem, p.stemIndex), branchGod: getTenGod(dayStem, D.HIDDEN_STEMS[p.branchIndex][0]) };
  }

  function godOccurrences(candidate, annual, group) {
    function matches(relation) {
      return ['stem', 'branch'].filter(function (part) {
        var god = relation[part + 'God'];
        return god && Math.floor(god.index / 2) === group;
      });
    }
    function names(relation) {
      return matches(relation).map(function (part) { return relation[part + 'God'].name; })
        .filter(function (name, i, all) { return all.indexOf(name) === i; });
    }
    var ds = candidate.chart.day.stemIndex;
    var natal = [];
    pillarsOf(candidate.chart).forEach(function (p) {
      var relation = candidate.relations.pillars[p[0]];
      matches(relation).forEach(function (part) {
        natal.push({ pillar: p[0], part: part, god: relation[part + 'God'].name });
      });
    });
    return {
      natal: natal,
      decades: candidate.daewoon.items.map(function (it) {
        return { order: it.k, fromAge: it.startAge, toAge: it.endAge, gods: names(pillarGods(ds, it.pillar)) };
      }).filter(function (it) { return it.gods.length > 0; }),
      annual: annual ? { year: annual.year, gods: names(annual) } : null
    };
  }

  function analyzeExtraFortune(topic, candidate, sex, annual) {
    // 십신 인덱스의 짝: 2 = 재성, 3 = 관성, 4 = 인성
    var group = topic === 'wealth' || (topic === 'love' && sex === 'male') ? 2 : 3;
    var result = godOccurrences(candidate, annual, group);
    if (topic === 'love') {
      result.peachBlossoms = pillarsOf(candidate.chart).filter(function (p) {
        return p[1].branchIndex % 3 === 0;  // 子·卯·午·酉
      }).map(function (p) { return { pillar: p[0], branch: D.BRANCHES[p[1].branchIndex] }; });
    }
    if (topic === 'career') result.support = godOccurrences(candidate, annual, 4);
    return result;
  }

  // 한 기둥(천간·지지 본기)을 내 사주(원국)와 견준 결과
  function fortuneOfPillar(chart, elements, p) {
    var ds = chart.day.stemIndex;
    var es = [['stem', D.STEM_ELEMENT[p.stemIndex]], ['branch', D.BRANCH_ELEMENT[p.branchIndex]]].map(function (x) {
      var c = elements.counts[x[1]];
      return { part: x[0], element: x[1], chartCount: c, effect: c <= 1 ? 'fill' : c >= 3 ? 'add' : 'balance' };
    });
    var result = pillarGods(ds, p);
    result.pillar = p;
    result.elements = es;
    result.dayBranchRelation = relationOf(chart.day.branchIndex, p.branchIndex);
    return result;
  }

  /* 세운(그 해 연주)과 월운(입춘 寅월 ~ 다음 해 소한 丑월). 시주가 없어도 동작 */
  function getFortune(chart, year, zone, cal) {
    if (!isInt(year) || year < D.MIN_YEAR || year > D.MAX_YEAR) return err('OUT_OF_RANGE', 'fortuneYear');
    try {
      var elements = getElements(chart);
      var yp = pillar(year - 4);
      var terms = cal.getJieBoundaries(year).slice(1).concat(cal.getJieBoundaries(year + 1)[0]);
      var out = fortuneOfPillar(chart, elements, yp);
      out.year = year;
      out.startMs = terms[0].utcMs;
      out.endMs = cal.getJieBoundaries(year + 1)[1].utcMs;
      out.months = terms.map(function (t, m) {
        var f = fortuneOfPillar(chart, elements, monthPillar(yp.stemIndex, m));
        var d = cal.fieldsOf(t.utcMs + cal.offsetAt(t.utcMs, zone) * 1000);
        var nx = m < 11 ? terms[m + 1] : cal.getJieBoundaries(year + 1)[1];
        var dn = cal.fieldsOf(nx.utcMs + cal.offsetAt(nx.utcMs, zone) * 1000);
        f.index = m;
        f.term = { nameKo: t.nameKo, hanja: t.hanja, utcMs: t.utcMs, month: d.month, day: d.day, year: d.year };
        f.endTerm = { nameKo: nx.nameKo, utcMs: nx.utcMs, month: dn.month, day: dn.day, year: dn.year };
        return f;
      });
      return ok(out);
    } catch (e) {
      if (e && e.code === 'DEPENDENCY_ERROR') return err('DEPENDENCY_ERROR', null, { message: e.message });
      throw e;
    }
  }

  App.saju = Object.freeze({
    mod: mod, pillar: pillar, pillarFromStemBranch: pillarFromStemBranch, pillarText: pillarText,
    getYearMonth: getYearMonth, gregorianToJdn: gregorianToJdn, getDayHour: getDayHour,
    getElements: getElements, getTenGod: getTenGod, getRelations: getRelations,
    startAgeFromDays: startAgeFromDays, getDaewoon: getDaewoon,
    normalizeSettings: normalizeSettings, calculateBirth: calculateBirth,
    monthPillar: monthPillar, relationOf: relationOf, getFortune: getFortune,
    compareCompatibility: compareCompatibility, analyzeExtraFortune: analyzeExtraFortune,
    getHourBoundary: getHourBoundary, getTermComparisons: getTermComparisons, verifyDayPillar: verifyDayPillar,
    pillarsOf: pillarsOf, elementRelation: elementRelation
  });
})(globalThis);
