/* calendar.js — 한국 음력 변환, 절입 어댑터, IANA 시간대 역변환, 경도·균시차 보정 (DOM 없음) */
(function (root) {
  'use strict';
  var App = root.SajuApp || (root.SajuApp = {});
  var D = App.data;

  var MIN = 60000, HOUR = 3600000, DAY = 86400000, KST_SEC = 32400;

  function ok(value) { return { ok: true, value: value }; }
  function err(code, field, details) {
    var e = { ok: false, code: code };
    if (field) e.field = field;
    if (details) e.details = details;
    return e;
  }

  function isInt(n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }

  function utcFields(y, mo, d, h, mi, s, ms) {
    var t = new Date(0);
    t.setUTCFullYear(y, mo - 1, d);
    t.setUTCHours(h || 0, mi || 0, s || 0, ms || 0);
    return t.getTime();
  }

  /* 밀리초 수치를 그레고리력 필드로 (UTC 게터 사용, 기기 시간대 무관) */
  function fieldsOf(ms) {
    var t = new Date(ms);
    return {
      year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate(),
      hour: t.getUTCHours(), minute: t.getUTCMinutes(), second: t.getUTCSeconds(),
      millisecond: t.getUTCMilliseconds()
    };
  }

  function isLeapYear(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function validGregorian(y, m, d) {
    if (!isInt(y) || !isInt(m) || !isInt(d) || m < 1 || m > 12 || d < 1) return false;
    var dim = [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    return d <= dim;
  }

  function createCalendar(deps) {
    deps = deps || {};
    var KLC = deps.KoreanLunarCalendar, LunarYear = deps.LunarYear, Solar = deps.Solar;
    var IntlRef = deps.Intl || root.Intl;
    if (typeof KLC !== 'function' || !LunarYear || !Solar || !IntlRef) {
      var depErr = new Error('DEPENDENCY_ERROR'); depErr.code = 'DEPENDENCY_ERROR'; throw depErr;
    }

    var fmtCache = Object.create(null);
    var segCache = Object.create(null);
    var jieCache = Object.create(null);

    /* ---------- 한국 음력 ---------- */
    function toSolarDate(input) {
      var dt = input && input.date;
      if (!dt) return err('INVALID_DATE', 'date');
      var y = dt.year, m = dt.month, d = dt.day;
      if (!isInt(y) || !isInt(m) || !isInt(d)) return err('INVALID_DATE', 'date');
      if (y < D.MIN_YEAR || y > D.MAX_YEAR) return err('OUT_OF_RANGE', 'date');
      if (input.calendar === 'lunar') {
        if (m < 1 || m > 12 || d < 1 || d > 30) return err('INVALID_DATE', 'date');
        var leap = !!input.leap;
        var c = new KLC();
        if (leap && !c.setLunarDate(y, m, 1, true)) return err('LEAP_MONTH_INVALID', 'date');
        c = new KLC();
        if (!c.setLunarDate(y, m, d, leap)) return err('INVALID_DATE', 'date');
        var l = c.getLunarCalendar();
        if (l.year !== y || l.month !== m || l.day !== d || !!l.intercalation !== leap) return err('INVALID_DATE', 'date');
        var s = c.getSolarCalendar();
        if (s.year < D.MIN_YEAR || s.year > D.MAX_YEAR) return err('OUT_OF_RANGE', 'date');
        return ok({ year: s.year, month: s.month, day: s.day });
      }
      if (!validGregorian(y, m, d)) return err('INVALID_DATE', 'date');
      return ok({ year: y, month: m, day: d });
    }

    /* ---------- 시간대 ---------- */
    function formatter(zone) {
      var f = fmtCache[zone];
      if (!f) {
        f = new IntlRef.DateTimeFormat('en-US', {
          timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23',
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit'
        });
        fmtCache[zone] = f;
      }
      return f;
    }

    function isValidZone(zone) {
      if (typeof zone !== 'string' || !zone) return false;
      try { formatter(zone); return true; } catch (e) { return false; }
    }

    /* 해당 UTC 순간의 현지 시계를 UTC 필드처럼 재조립한 수치 (초 단위) */
    function localNumber(sec, zone) {
      var parts = formatter(zone).formatToParts(new Date(sec)), v = {};
      for (var i = 0; i < parts.length; i++) v[parts[i].type] = parts[i].value;
      var y = parseInt(v.year, 10);
      if (v.era && /^B/i.test(v.era)) y = 1 - y;
      return utcFields(y, +v.month, +v.day, +v.hour % 24, +v.minute, +v.second, 0);
    }

    function offsetAt(utcMs, zone) {
      var sec = Math.floor(utcMs / 1000) * 1000;
      return Math.round((localNumber(sec, zone) - sec) / 1000);
    }

    /* [W−36h, W+60h] 구간을 일정 오프셋 UTC 구간으로 분할 */
    function segmentsFor(zone, W) {
      var key = zone + '|' + W;
      if (segCache[key]) return segCache[key];
      var start = W - 36 * HOUR, end = W + 60 * HOUR, step = 30 * MIN;
      var segs = [], segStart = start, prevT = start, prevOff = offsetAt(start, zone);
      while (prevT < end) {
        var t = Math.min(prevT + step, end);
        if (offsetAt(t, zone) !== prevOff) {
          var lo = prevT, hi = t; // offsetAt(lo)=prevOff, offsetAt(hi)!=prevOff
          while (hi - lo > 1000) {
            var mid = lo + Math.max(1, Math.floor((hi - lo) / 2000)) * 1000;
            if (offsetAt(mid, zone) === prevOff) lo = mid; else hi = mid;
          }
          segs.push({ start: segStart, end: hi, offsetSec: prevOff });
          segStart = hi; prevOff = offsetAt(hi, zone); prevT = hi; // 표본 사이 재전환 대비: 전환 지점부터 다시 탐색
        } else {
          prevT = t;
        }
      }
      segs.push({ start: segStart, end: end, offsetSec: prevOff });
      segCache[key] = segs;
      return segs;
    }

    function resolveWallTime(date, time, zone) {
      if (!isValidZone(zone)) return err('INVALID_ZONE', 'zone');
      var W = utcFields(date.year, date.month, date.day, 0, 0, 0, 0);
      var L = W + time.hour * HOUR + time.minute * MIN + (time.second || 0) * 1000;
      var segs = segmentsFor(zone, W), out = [];
      for (var i = 0; i < segs.length; i++) {
        var u = L - segs[i].offsetSec * 1000;
        if (u >= segs[i].start && u < segs[i].end && localNumber(u, zone) === L) {
          if (!out.some(function (c) { return c.utcMs === u; })) out.push({ utcMs: u, offsetSec: segs[i].offsetSec });
        }
      }
      out.sort(function (a, b) { return a.utcMs - b.utcMs; });
      return ok(out);
    }

    function localDateIntervals(date, zone) {
      if (!isValidZone(zone)) return err('INVALID_ZONE', 'zone');
      var W = utcFields(date.year, date.month, date.day, 0, 0, 0, 0);
      var segs = segmentsFor(zone, W), out = [];
      for (var i = 0; i < segs.length; i++) {
        var o = segs[i].offsetSec * 1000;
        var a = Math.max(segs[i].start, W - o), b = Math.min(segs[i].end, W + DAY - o);
        if (a < b) out.push({ startMs: a, endMs: b, offsetSec: segs[i].offsetSec });
      }
      out.sort(function (x, y) { return x.startMs - y.startMs; });
      return ok(out);
    }

    /* ---------- 절입 ---------- */
    function getJieBoundaries(sourceYear) {
      if (jieCache[sourceYear]) return jieCache[sourceYear];
      var jds = LunarYear.fromYear(sourceYear).getJieQiJulianDays();
      if (!jds || jds.length < 25) throw depError('jieqi length');
      var list = [];
      for (var k = 0; k < 12; k++) {
        var s = Solar.fromJulianDay(jds[2 + 2 * k]);
        var y = s.getYear(), mo = s.getMonth();
        if (y !== sourceYear || mo !== k + 1) throw depError('jieqi month ' + sourceYear + '/' + k);
        var utc = utcFields(y, mo, s.getDay(), s.getHour(), s.getMinute(), s.getSecond(), 0) - 8 * HOUR;
        if (list.length && utc <= list[list.length - 1].utcMs) throw depError('jieqi order ' + sourceYear);
        var j = D.JIE[k];
        list.push(Object.freeze({ id: j.id, nameKo: j.nameKo, hanja: j.hanja, sourceYear: sourceYear, monthIndex: j.monthIndex, utcMs: utc }));
      }
      jieCache[sourceYear] = Object.freeze(list);
      return jieCache[sourceYear];
    }
    function depError(msg) { var e = new Error('DEPENDENCY_ERROR: ' + msg); e.code = 'DEPENDENCY_ERROR'; return e; }

    /* u의 UTC 연도 전년·당년·다음 해 절입을 합친 정렬 배열 */
    function termsAround(u) {
      var y = new Date(u).getUTCFullYear();
      return getJieBoundaries(y - 1).concat(getJieBoundaries(y), getJieBoundaries(y + 1));
    }

    /* ---------- 태양시 보정 ---------- */
    function equationOfTimeMinutes(u) {
      var t = new Date(u), y = t.getUTCFullYear();
      var N = Math.floor((u - Date.UTC(y, 0, 1)) / DAY) + 1;
      var H = t.getUTCHours() + t.getUTCMinutes() / 60 + (t.getUTCSeconds() + t.getUTCMilliseconds() / 1000) / 3600;
      var Dy = isLeapYear(y) ? 366 : 365;
      var g = (2 * Math.PI / Dy) * (N - 1 + (H - 12) / 24);
      return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
        - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    }

    function dstInfo(zone, offsetSec) {
      if (zone === D.KR_ZONE) {
        var dst = (offsetSec === 34200 || offsetSec === 36000);
        return { known: true, minutes: dst ? 60 : 0 };
      }
      return { known: false, minutes: null };
    }

    function getAppliedClock(u, place, settings, knownOffsetSec) {
      var O = (typeof knownOffsetSec === 'number') ? knownOffsetSec : offsetAt(u, place.zone);
      var lonMin = 0, eotMin = 0;
      var useLon = !!settings.longitudeCorrection;
      if (useLon) {
        lonMin = place.longitudeDeg * 4 - O / 60;
        while (lonMin < -720) lonMin += 1440;
        while (lonMin >= 720) lonMin -= 1440;
        if (settings.equationOfTime) eotMin = equationOfTimeMinutes(u);
      }
      /* 지침: 경도 보정을 쓰지 않으면 한국 출생은 그 순간을 현행 표준시(UTC+9)로 환산한다
         (1954~61년 UTC+8:30, 서머타임 기간 자동 반영). 해외는 당시 현지 법정시 그대로. */
      var stdMin = 0;
      if (!useLon && settings.kstStandard !== false && place.zone === D.KR_ZONE) stdMin = (KST_SEC - O) / 60;
      var totalMs = Math.round((lonMin + eotMin + stdMin) * MIN);
      var wallMs = u + O * 1000 + totalMs;
      return {
        utcMs: u, offsetSec: O, dst: dstInfo(place.zone, O),
        localClock: fieldsOf(u + O * 1000),
        baseOffsetSec: stdMin ? KST_SEC : O, standardShiftMin: stdMin,
        longitudeCorrectionMin: lonMin, equationOfTimeMin: eotMin, totalCorrectionMin: totalMs / MIN,
        wallMs: wallMs, clock: fieldsOf(wallMs)
      };
    }

    /* 런타임 Intl의 서울 역사 오프셋 확인 */
    var seoulHistoryOk = null;
    function checkSeoulHistory() {
      if (seoulHistoryOk === null) {
        try {
          seoulHistoryOk = offsetAt(Date.UTC(1900, 0, 1, 3, 32, 8), D.KR_ZONE) === 30472 &&
            offsetAt(Date.UTC(1956, 0, 15, 3, 30), D.KR_ZONE) === 30600 &&
            offsetAt(Date.UTC(1988, 4, 15, 1, 30), D.KR_ZONE) === 36000;
        } catch (e) { seoulHistoryOk = false; }
      }
      return seoulHistoryOk;
    }

    return {
      toSolarDate: toSolarDate, offsetAt: offsetAt, isValidZone: isValidZone,
      resolveWallTime: resolveWallTime, localDateIntervals: localDateIntervals,
      getJieBoundaries: getJieBoundaries, termsAround: termsAround,
      equationOfTimeMinutes: equationOfTimeMinutes, getAppliedClock: getAppliedClock,
      checkSeoulHistory: checkSeoulHistory, fieldsOf: fieldsOf, utcFields: utcFields
    };
  }

  App.calendar = Object.freeze({
    createCalendar: createCalendar, validGregorian: validGregorian, isLeapYear: isLeapYear,
    fieldsOf: fieldsOf, utcFields: utcFields
  });
})(globalThis);
