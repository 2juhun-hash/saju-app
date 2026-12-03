/* ai.js — AI 풀이(GPT): 요청 페이로드·캐시 키·스트리밍 파싱·키/캐시 저장. DOM 접근 없음, fetch/storage는 매개변수로 받는다.
   API 키는 코드·로그에 두지 않는다(localStorage에만 저장, 요청 헤더에만 사용). */
(function (root) {
  'use strict';
  var App = root.SajuApp;
  if (!App) return;
  var D = App.data, S = App.saju, I = App.interpret;

  var API = 'https://api.openai.com/v1';
  var MAX_TOKENS = 1500;
  var K_KEY = 'saju.ai.key', K_MODEL = 'saju.ai.model', K_MODELS = 'saju.ai.models', K_CACHE = 'saju.ai.cache';
  var CACHE_MAX = 20;

  var SYSTEM_PROMPT = [
    '너는 사주 이야기를 쉽게 들려주는 친절한 선생님이야.',
    '받은 데이터는 이미 계산된 사주 값이야. 새로 계산하거나 바꾸지 마.',
    '초등학생도 알아듣게 해요체로 써. 한 문장은 40자 이하로 짧게 끊어.',
    '어려운 말은 쓰지 말고, 쓰면 바로 쉬운 말로 풀어 줘.',
    '아래 소제목을 이 순서대로, 소제목마다 짧은 문단 한 개씩 써. 소제목은 "## 성격", "## 오행", "## 대운", "## 올해", "## 내년", "## 월별" 형식이야.',
    '"## 월별"에는 올해 12달을 한 달에 한 줄씩 "- 2월: ..." 형식으로 써.',
    '금지: 미래를 단정하는 말, 돈·건강·결혼·이별·사고를 확정하는 말, 겁주는 말.',
    '"~일 수 있어요", "~하면 좋아요"처럼 부드럽게 말하고, 조심할 점도 응원하는 말투로 써.',
    '맨 끝에 "재미로 보는 참고용이에요." 라는 안내를 한 줄 넣어.'
  ].join('\n');

  /* ---------- 요청 페이로드: 계산값만 (생년월일 원문·출생지 이름 없음) ---------- */
  function buildPillars(input) {
    var c = input.chart, rel = input.relations, keys = ['year', 'month', 'day', 'hour'];
    var pillars = {};
    keys.forEach(function (k) {
      var p = c[k];
      if (!p) return;
      pillars[k] = {
        ganji: S.pillarText(p),
        stemElement: D.ELEMENTS[D.STEM_ELEMENT[p.stemIndex]],
        branchElement: D.ELEMENTS[D.BRANCH_ELEMENT[p.branchIndex]],
        stemTenGod: rel.pillars[k].stemGod ? rel.pillars[k].stemGod.name : '일간',
        branchTenGod: rel.pillars[k].branchGod.name
      };
    });
    return pillars;
  }

  function elementCounts(elements) {
    return D.ELEMENTS.reduce(function (o, name, i) { o[name] = elements.counts[i]; return o; }, {});
  }

  /* input: { sex, chart, elements, relations, daewoon, fortunes:[S.getFortune().value], extra? } */
  function buildPayload(input) {
    var c = input.chart, rel = input.relations;
    var ds = c.day.stemIndex, dw = input.daewoon;
    var payload = {
      sex: input.sex === 'male' ? '남성' : '여성',
      dayMaster: D.STEMS[ds] + '(' + D.ELEMENTS[D.STEM_ELEMENT[ds]] + ')',
      pillars: buildPillars(input),
      elementCounts: elementCounts(input.elements),
      tenGodCounts: D.TEN_GODS.reduce(function (o, name, i) { if (rel.counts[i]) o[name] = rel.counts[i]; return o; }, {}),
      daewoon: {
        direction: dw.forward ? '순행' : '역행',
        startAge: dw.startAge,
        items: dw.items.map(function (it) {
          return { fromAge: it.startAge, toAge: it.endAge, ganji: S.pillarText(it.pillar) };
        })
      },
      fortunes: input.fortunes.map(function (f) {
        return {
          year: f.year, ganji: S.pillarText(f.pillar),
          months: f.months.map(function (m) { return { month: m.term.month, term: m.term.nameKo, ganji: S.pillarText(m.pillar) }; })
        };
      })
    };
    if (input.extra) {
      var topics = Object.keys(I.EXTRA_TITLES).filter(function (topic) { return input.extra.topics.includes(topic); });
      if (topics.length) {
        var readings = {};
        topics.forEach(function (topic) {
          if (topic === 'compatibility') {
            var partner = input.extra.partner;
            // 후보 객체에는 입력 시각을 되살릴 수 있는 값이 있으므로 필요한 계산값만 고른다.
            readings[topic] = partner ? {
              partner: { pillars: buildPillars(partner), elementCounts: elementCounts(partner.elements) },
              comparison: S.compareCompatibility(input, partner)
            } : null;
          } else {
            readings[topic] = S.analyzeExtraFortune(topic, input, input.sex, input.extra.annual);
          }
        });
        payload.extra = { topics: topics, readings: readings };
      }
    }
    return payload;
  }

  function buildMessages(payload) {
    var prompt = SYSTEM_PROMPT;
    if (payload.extra) {
      var topics = payload.extra.topics;
      prompt += '\n월별 뒤, 참고 안내 앞에 고른 소제목만 이 순서로 써. ' +
        topics.map(function (topic) { return '"## ' + I.EXTRA_TITLES[topic] + '"'; }).join(', ') + '.';
      if (topics.includes('compatibility')) {
        prompt += payload.extra.readings.compatibility
          ? '\n"나와 잘 맞는 사이(궁합)"은 "잘 맞는 점", "서로 맞춰 갈 점", "함께 하면 좋은 활동"으로 나눠. 점수를 매기지 마.'
          : '\n상대 값이 비었으면 "' + I.PARTNER_NEEDED + '"만 적어.';
      }
      if (topics.some(function (topic) { return topic !== 'compatibility'; })) {
        prompt += '\n나머지 항목은 태어날 때 모습의 개수와 위치, 10년 흐름, 한 해 흐름을 초등학생도 알 쉬운 말로 알려 줘.';
      }
      if (topics.includes('love')) prompt += '\n"마음과 친구 운(사랑운)"은 눈에 띄는 매력 표시(도화)도 알려 줘.';
      if (topics.includes('career')) prompt += '\n"일과 역할 운(관운)"은 배우고 도움받는 힘(인성)도 알려 줘.';
      prompt += '\n한자 용어(재성·관성·도화·육합·충 등)는 쉬운 말로 풀고 필요하면 괄호로만 적어. 문장은 40자 이하 해요체로 써. 부자, 결혼, 이별, 승진을 약속하거나 예고하는 문장은 쓰지 마.';
    }
    return [
      { role: 'system', content: prompt },
      { role: 'user', content: '아래는 계산된 사주 값이야. 이 값으로만 풀이해 줘.\n' + JSON.stringify(payload) }
    ];
  }

  /* 같은 입력 + 같은 모델 = 같은 키 (FNV-1a 32bit 두 번, 접두 포함) */
  function hash(str) {
    var a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      a ^= ch; a = Math.imul(a, 0x01000193) >>> 0;
      b ^= ch; b = Math.imul(b, 0x85ebca6b) >>> 0;
    }
    return a.toString(16) + b.toString(16);
  }
  function cacheKey(payload, model) { return 'v1:' + hash(JSON.stringify(payload) + '|' + model); }

  /* ---------- 모델 선택 ---------- */
  function filterGptModels(list) {
    return (list || []).map(function (m) { return m && m.id; })
      .filter(function (id) {
        return typeof id === 'string' && /^gpt-/.test(id) &&
          !/(audio|realtime|image|transcribe|tts|embedding|search|instruct|moderation|codex|chat-latest)/.test(id);
      })
      .sort(function (x, y) { return x < y ? -1 : x > y ? 1 : 0; });
  }
  function versionOf(id) { var m = /^gpt-(\d+(?:\.\d+)?)/.exec(id); return m ? parseFloat(m[1]) : 0; }
  function newer(a, b) {
    var d = versionOf(b) - versionOf(a);
    if (d) return d;
    var da = /-\d{4}-\d{2}-\d{2}$/.test(a), db = /-\d{4}-\d{2}-\d{2}$/.test(b);
    if (da !== db) return da ? 1 : -1;       // 날짜 꼬리표 없는 이름 우선
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function pickDefaultModel(ids) {
    var minis = ids.filter(function (id) { return id.indexOf('mini') >= 0; }).sort(newer);
    return minis[0] || ids.slice().sort(newer)[0] || '';
  }

  /* ---------- 저장소 (localStorage, 모두 try/catch) ---------- */
  /* ls: localStorage(기기에 남음), ss: sessionStorage(이번 탭만). 키는 persist=false면 ss에만 둔다. */
  function makeStore(ls, ss) {
    ss = ss || { getItem: function () { return null; }, setItem: function () { throw new Error('x'); }, removeItem: function () {} };
    function sget(k) { try { return ss.getItem(k); } catch (e) { return null; } }
    function sset(k, v) { try { ss.setItem(k, v); return true; } catch (e) { return false; } }
    function sdel(k) { try { ss.removeItem(k); } catch (e) { /* 무시 */ } }
    function get(k) { try { return ls.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { ls.setItem(k, v); return true; } catch (e) { return false; } }
    function del(k) { try { ls.removeItem(k); } catch (e) { /* 무시 */ } }
    function readCache() { try { var o = JSON.parse(get(K_CACHE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
    return {
      getKey: function () { return sget(K_KEY) || get(K_KEY) || ''; },
      isSessionKey: function () { return !!sget(K_KEY); },
      setKey: function (k, persist) {
        if (persist === false) { if (!sset(K_KEY, k)) return false; del(K_KEY); return true; }
        if (!set(K_KEY, k)) return false; sdel(K_KEY); return true;
      },
      clearKey: function () { del(K_KEY); sdel(K_KEY); del(K_MODELS); },
      getModel: function () { return get(K_MODEL) || ''; },
      setModel: function (m) { return set(K_MODEL, m); },
      getModels: function () { try { var a = JSON.parse(get(K_MODELS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
      setModels: function (a) { return set(K_MODELS, JSON.stringify(a)); },
      getCache: function (k) { var v = readCache()[k]; return typeof v === 'string' ? v : null; },
      setCache: function (k, text) {
        var o = readCache(); delete o[k]; o[k] = text;
        Object.keys(o).slice(0, Math.max(0, Object.keys(o).length - CACHE_MAX)).forEach(function (old) { delete o[old]; });
        return set(K_CACHE, JSON.stringify(o));
      }
    };
  }
  function lastFour(key) { return key ? key.slice(-4) : ''; }

  /* ---------- 오류 분류 ---------- */
  var ERR_TEXT = {
    NO_KEY: 'API 키가 없어요. 위쪽 "AI 풀이(GPT)" 설정에서 키를 저장해 주세요.',
    UNAUTHORIZED: 'API 키가 맞지 않아요. 키를 다시 확인해 주세요. (오류 401)',
    RATE_LIMIT: '요청이 너무 많거나 사용 한도를 넘었어요. 잠시 뒤에 다시 해 주세요. (오류 429)',
    NETWORK: '인터넷 연결이나 브라우저 설정 때문에 AI에 닿지 못했어요.',
    ABORTED: '받기를 멈췄어요.',
    HTTP: 'AI가 요청을 받아 주지 않았어요.',
    EMPTY: 'AI가 빈 답을 보냈어요. 다시 해 주세요.',
    INCOMPLETE: 'AI의 답이 중간에 끊겼어요. 받은 부분은 저장하지 않았어요. 다시 해 주세요.',
    TRUNCATED: 'AI의 답이 길이 제한으로 잘렸어요. 저장하지 않았어요. 다시 해 주세요.'
  };
  function makeError(code, status) {
    var e = new Error(ERR_TEXT[code] || ERR_TEXT.HTTP);
    e.code = code; e.status = status || null;
    return e;
  }

  /* ---------- 스트리밍(SSE) 파서 ---------- */
  function createSseParser(onDelta) {
    var buf = '';
    var st = { finish: null, done: false, error: false };
    function line(l) {
      if (l.indexOf('data:') !== 0) return;
      var d = l.slice(5).trim();
      if (!d) return;
      if (d === '[DONE]') { st.done = true; return; }
      var j; try { j = JSON.parse(d); } catch (e) { return; }
      if (j && j.error) { st.error = true; return; }
      var ch = j && j.choices && j.choices[0];
      if (ch && typeof ch.finish_reason === 'string' && ch.finish_reason) st.finish = ch.finish_reason;
      var t = ch && ch.delta && ch.delta.content;
      if (typeof t === 'string' && t) onDelta(t);
    }
    return {
      state: st,
      feed: function (chunk) {
        buf += chunk;
        var parts = buf.split(/\r?\n/);
        buf = parts.pop();
        parts.forEach(line);
      },
      end: function () { if (buf) { line(buf); buf = ''; } }
    };
  }

  function listModels(fetchFn, key) {
    return fetchFn(API + '/models', { headers: { Authorization: 'Bearer ' + key } }).then(function (res) {
      if (res.status === 401) throw makeError('UNAUTHORIZED', 401);
      if (!res.ok) throw makeError('HTTP', res.status);
      return res.json();
    }, function () { throw makeError('NETWORK'); }).then(function (j) { return filterGptModels(j && j.data); });
  }

  /* 채팅 스트리밍. 400이면 max_completion_tokens → max_tokens로 1회 재시도. 반환: Promise<전체 텍스트> */
  function streamChat(fetchFn, opt) {
    var textAll = '';
    function attempt(tokenParam) {
      var body = { model: opt.model, messages: opt.messages, stream: true };
      body[tokenParam] = opt.maxTokens || MAX_TOKENS;
      return fetchFn(API + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + opt.key },
        body: JSON.stringify(body),
        signal: opt.signal
      }).then(function (res) {
        if (res.status === 400 && tokenParam === 'max_completion_tokens') return attempt('max_tokens');
        if (res.status === 401) throw makeError('UNAUTHORIZED', 401);
        if (res.status === 429) throw makeError('RATE_LIMIT', 429);
        if (!res.ok) throw makeError('HTTP', res.status);
        return readBody(res);
      }, function (e) { throw (e && e.name === 'AbortError') ? makeError('ABORTED') : makeError('NETWORK'); });
    }
    function readBody(res) {
      var parser = createSseParser(function (t) { textAll += t; if (opt.onDelta) opt.onDelta(t, textAll); });
      var dec = new root.TextDecoder('utf-8');
      var reader = res.body.getReader();
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) {
            parser.feed(dec.decode()); parser.end();
            var st = parser.state;
            if (st.error) throw makeError('INCOMPLETE');
            if (st.finish === 'length') throw makeError('TRUNCATED');
            if (st.finish !== 'stop' || !st.done) throw makeError('INCOMPLETE');   // 끝 표시 없이 끊긴 답은 쓰지 않는다
            return textAll;
          }
          parser.feed(dec.decode(r.value, { stream: true }));
          return pump();
        }, function (e) { throw (e && e.name === 'AbortError') ? makeError('ABORTED') : makeError('NETWORK'); });
      }
      return pump().then(null, function (e) { throw e && e.code ? e : makeError('NETWORK'); });
    }
    return attempt('max_completion_tokens').then(function (t) {
      if (!t.trim()) throw makeError('EMPTY');
      return t;
    });
  }

  /* ---------- 간단 마크다운: 제목(#, ##, ###)·목록(-, *, 1.)·문단만. 반환은 데이터(DOM 아님) ---------- */
  function parseBlocks(text) {
    var out = [], para = [];
    function flush() { if (para.length) { out.push({ type: 'p', text: para.join(' ') }); para = []; } }
    String(text || '').split(/\r?\n/).forEach(function (raw) {
      var l = raw.trim(), m;
      if (!l) { flush(); return; }
      if ((m = /^#{1,3}\s+(.*)$/.exec(l))) { flush(); out.push({ type: 'h', text: strip(m[1]) }); return; }
      if ((m = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l))) { flush(); out.push({ type: 'li', text: strip(m[1]) }); return; }
      para.push(strip(l));
    });
    flush();
    return out;
  }
  function strip(s) { return s.replace(/\*\*|__|`/g, '').trim(); }

  /* ---------- 최신 요청만 인정하는 표 (키 삭제·재저장 뒤 늦게 도착한 응답 무효화) ---------- */
  function makeGuard() {
    var n = 0;
    return { next: function () { return ++n; }, isCurrent: function (t) { return t === n; } };
  }

  /* ---------- 공유 PDF 한 칸: create()는 { promise, cancel? }을 돌려준다.
     실패하면 칸을 비워 다음 get()이 새로 만든다. cancelPending/invalidate는 진행 중 작업을 즉시 거절한다. ---------- */
  function makeSlot(create) {
    var entry = null;
    function drop(e) { if (entry === e) entry = null; }
    return {
      get: function () {
        if (entry) return entry;
        var inner = create(), e = { built: inner.built, settled: false };
        entry = e;
        e.promise = new Promise(function (ok, fail) {
          e.abort = function () { if (e.settled) return; e.settled = true; if (inner.cancel) inner.cancel(); fail(makeError('ABORTED')); };
          inner.promise.then(function (v) { e.settled = true; ok(v); }, function (err) { e.settled = true; drop(e); fail(err); });
        });
        e.promise.catch(function () { drop(e); });
        return e;
      },
      peek: function () { return entry; },
      cancelPending: function () { var e = entry; if (e && !e.settled) { drop(e); e.abort(); } },
      invalidate: function () { var e = entry; entry = null; if (e) e.abort(); }
    };
  }

  App.ai = Object.freeze({
    makeGuard: makeGuard, makeSlot: makeSlot,
    API: API, MAX_TOKENS: MAX_TOKENS, SYSTEM_PROMPT: SYSTEM_PROMPT, ERR_TEXT: ERR_TEXT,
    buildPayload: buildPayload, buildMessages: buildMessages, cacheKey: cacheKey,
    filterGptModels: filterGptModels, pickDefaultModel: pickDefaultModel,
    makeStore: makeStore, lastFour: lastFour,
    createSseParser: createSseParser, listModels: listModels, streamChat: streamChat, parseBlocks: parseBlocks
  });
})(globalThis);
