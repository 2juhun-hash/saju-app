/* 15차: 한자어 옆 한글 풀이.
   괄호 밖에 홀로 나온 사주 한자 용어를 "쉬운 말(한자 용어)"로 바꾼다. 화면·PDF·AI 답에 같은 규칙.
   - 이미 괄호 안에 있는 용어는 건드리지 않는다(여러 번 돌려도 결과가 같다).
   - 낱말 속 글자(열정인, 상관없어요, 지지해요, 세운 계획, 일주일, 연주해요)는 건드리지 않는다.
   - 뒤에 붙은 조사는 쉬운 말 끝소리에 맞춘다(코치(편관)는). */
(function (root) {
  'use strict';
  var App = root.SajuApp = root.SajuApp || {};

  // 쉬운 말은 앱 기본 풀이(interpret.js EASY_GOD, report.js)와 같은 말
  var GODS = { 비견: '단짝 친구', 겁재: '라이벌 친구', 식신: '요리사', 상관: '아이디어 대장', 편재: '탐험가',
    정재: '살림꾼', 편관: '코치', 정관: '담임 선생님', 편인: '박사님', 정인: '돌봐 주는 어른' };
  var WORDS = {
    일간: '나를 나타내는 글자', 십신: '글자의 역할', 원국: '태어날 때 받은 여덟 글자', 오행: '다섯 기운',
    천간: '윗글자', 지지: '아랫글자', 지장간: '숨은 글자', 간지: '글자 짝', 본기: '대표 글자',
    용신: '가장 필요한 기운', 희신: '돕는 기운', 기신: '줄일 기운', 구신: '줄일 기운을 돕는 기운', 조후: '계절 맞추기',
    격국: '사주의 뼈대', 대운: '10년 흐름', 세운: '올해 흐름', 월운: '달마다 흐름',
    신강: '힘이 넉넉함', 신약: '힘이 여림', 중화: '힘이 알맞음', 사령: '달을 맡은 글자',
    득령: '달의 힘', 득지: '뿌리', 득세: '둘레 도움',
    비겁: '나와 닮은 기운', 식상: '내가 펼치는 기운', 재성: '돈을 다루는 기운', 관성: '나를 다잡는 기운', 인성: '나를 돕는 기운',
    천간합: '윗글자끼리 손잡음', 천간충: '윗글자끼리 부딪힘', 육합: '아랫글자끼리 손잡음', 삼합: '세 글자가 한편', 방합: '같은 계절 글자 모임',
    신살: '별', 도화: '매력 별', 역마: '움직임 별', 화개: '생각 별', 양인: '밀고 나가는 별', 관운: '일과 역할 흐름',
    입춘: '봄이 시작되는 날', 절입: '새 달이 시작되는 때', 절기: '계절 마디',
    상반기: '앞의 여섯 달', 하반기: '뒤의 여섯 달',
    연주: '해 기둥', 월주: '달 기둥', 일주: '날 기둥', 시주: '시 기둥',
    '일·시주': '날·시 기둥', '경도 보정': '태어난 곳 시간 맞춤', 균시차: '해 시간 차이 맞춤',
    야자시: '밤 12시에 날 바꾸기', 자시: '밤 11시~새벽 1시', 정자시: '밤 11시에 날 바꾸기', 순행: '앞으로 흐름', 역행: '거꾸로 흐름'
  };
  Object.keys(GODS).forEach(function (k) { WORDS[k] = GODS[k]; });
  // 이 글자가 뒤에 오면 일상 낱말이라 풀지 않는다
  var NOT_BEFORE = { 상관: '없있', 지지: '하해했받', 연주: '하해했', 일주: '일', 사령: '관부', 세운: '', 인성: '격' };
  // 세운은 '계획을 세운'처럼 동사와 같아서, 해(년) 뒤나 '분석' 앞에서만 푼다
  function seunOk(before, after) { return /\d년\s*$/.test(before) || /^\s*분석/.test(after) || /^[은이과와의을를]/.test(after) || before === '' || /[\t\n#]$/.test(before); }

  var HEADINGS = [
    [/사주 원국 총괄표/g, '여덟 글자 한눈에 보기(사주 원국 총괄표)'],
    [/오행 분포표/g, '다섯 기운 나눠 보기(오행 분포표)'],
    [/일간 강약 분석/g, '내 글자의 힘 살펴보기(일간 강약 분석)'],
    [/격국 및 용신/g, '사주의 뼈대와 가장 필요한 기운(격국 및 용신)'],
    [/(\d+년) 세운 분석/g, '$1 올해 흐름(세운 분석)'],
    [/(\d+년) 월운 분석/g, '$1 달마다 흐름(월운 분석)']
  ];
  // 달을 여는 절기 12개의 쉬운 이름
  var TERM_EASY = { 입춘: '봄이 시작되는 날', 경칩: '개구리가 깨는 날', 청명: '하늘이 맑아지는 날', 입하: '여름이 시작되는 날',
    망종: '씨를 뿌리는 날', 소서: '더위가 시작되는 날', 입추: '가을이 시작되는 날', 백로: '흰 이슬이 내리는 날',
    한로: '찬 이슬이 내리는 날', 입동: '겨울이 시작되는 날', 대설: '눈이 많이 오는 날', 소한: '추위가 시작되는 날' };
  Object.keys(TERM_EASY).forEach(function (k) { if (!WORDS[k]) WORDS[k] = TERM_EASY[k]; });
  // 60갑자: 윗글자 색 + 아랫글자 띠 동물 (병오 → 붉은 말)
  var STEM_KO = '갑을병정무기경신임계', BR_KO = '자축인묘진사오미신유술해';
  var COLOR = ['푸른', '푸른', '붉은', '붉은', '누런', '누런', '흰', '흰', '검은', '검은'];
  var ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var GANJI = {};
  for (var gi = 0; gi < 60; gi++) GANJI[STEM_KO.charAt(gi % 10) + BR_KO.charAt(gi % 12)] = COLOR[gi % 10] + ' ' + ANIMAL[gi % 12];
  Object.keys(GANJI).forEach(function (k) { if (!WORDS[k]) WORDS[k] = GANJI[k]; });
  // 간지는 일상 낱말(갑자기, 기사를)과 겹치므로 뒤가 낱말 끝이거나 짧은 조사일 때만 푼다
  // 흔한 낱말과 같은 간지는 뒤에 조사도 없을 때만 푼다(기사를, 신사가, 임신이)
  var GANJI_WORD = { 기사: 1, 신사: 1, 임신: 1, 병자: 1, 무술: 1, 신축: 1, 경인: 1, 정사: 1, 무인: 1, 갑자: 1 };
  function ganjiOk(term, after) { if (/^(?:[^가-힣]|$)/.test(after)) return true; if (GANJI_WORD[term]) return false; return /^(?:와|과|의|은|는|이|가|을|를|로|도|에|부터|이에요|예요)(?![가-힣])/.test(after); }
  // 띠 달 이름(술월 등) → 대략 몇 월인지 (절기는 양력 날짜가 거의 같다)
  var MONTH_OF = { 인: 2, 묘: 3, 진: 4, 사: 5, 오: 6, 미: 7, 신: 8, 유: 9, 술: 10, 해: 11, 자: 12, 축: 1 };
  Object.keys(MONTH_OF).forEach(function (b) { WORDS[b + '월'] = MONTH_OF[b] + '월쯤'; });

  // 격 이름: 편인격 → 박사님 모습(편인격)
  var godNames = Object.keys(GODS).join('|');
  var TERMS = Object.keys(WORDS).sort(function (a, b) { return b.length - a.length; });
  var TERM_RE = new RegExp('(' + godNames + ')격|' + TERMS.join('|'), 'g');

  function hasBatchim(ch) { var c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? c % 28 : -1; }
  // 조사 맞추기: 쉬운 말 끝소리(받침 있으면 은/이/을/과/이에요, ㄹ받침이면 로)
  function fixParticle(easy, rest) {
    var b = hasBatchim(easy.charAt(easy.length - 1));
    if (b < 0) return rest;
    var has = b > 0, rieul = b === 8;
    var m = /^(이에요|예요|으로|로|은|는|이|가|을|를|과|와)(?![가-힣])|^(이에요|예요|으로|로|은|는|을|를|과|와)/.exec(rest);
    if (!m) return rest;
    var p = m[0], q = p;
    if (p === '은' || p === '는') q = has ? '은' : '는';
    else if (p === '을' || p === '를') q = has ? '을' : '를';
    else if (p === '과' || p === '와') q = has ? '과' : '와';
    else if (p === '이에요' || p === '예요') q = has ? '이에요' : '예요';
    else if (p === '으로' || p === '로') q = has && !rieul ? '으로' : '로';
    else if (p === '이' || p === '가') q = has ? '이' : '가';
    return q + rest.slice(p.length);
  }

  // 괄호 밖 부분만 바꾼다
  function glossPlain(s) {
    s = s.replace(/(^|[^가-힣])([자축인묘진사오미신유술해])월\(([^)]*)\)/g, function (all, pre, br, inner) {
      var tm = /^([가-힣]{2})(.*)$/.exec(inner), term = tm && TERM_EASY[tm[1]] ? tm[1] : '', rest = term ? tm[2] : '';
      if (!term) return pre + MONTH_OF[br] + '월쯤(' + br + '월·' + inner + ')';
      // 예: 술월(한로부터) → 10월쯤, 찬 이슬 내리는 날(술월·한로)부터
      return pre + MONTH_OF[br] + '월쯤, ' + TERM_EASY[term] + '(' + br + '월·' + term + ')' + rest;
    });
    s = s.replace(/부터\)?이에요/g, function (m) { return m.replace('이에요', '예요'); });
    HEADINGS.forEach(function (h) {
      s = s.replace(h[0], function (all) {
        var off = arguments[arguments.length - 2], str = arguments[arguments.length - 1];
        if (str.charAt(off - 1) === '(') return all;   // 이미 풀이한 제목
        return all.replace(new RegExp(h[0].source), h[1]);
      });
    });
    var out = '', depth = 0, i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '(') { depth++; out += ch; i++; continue; }
      if (ch === ')') { depth = Math.max(0, depth - 1); out += ch; i++; continue; }
      if (depth > 0) { out += ch; i++; continue; }
      TERM_RE.lastIndex = i;
      var m = TERM_RE.exec(s);
      if (!m || m.index !== i) { out += ch; i++; continue; }
      var term = m[0], before = s.slice(0, i), after = s.slice(i + term.length);
      var prevCh = before.charAt(before.length - 1);
      var nb = NOT_BEFORE[term];
      // 용어 바로 뒤 괄호가 한자뿐이면(입춘(立春)) 한글 풀이를 앞에 붙이고 괄호에 함께 넣는다
      var hz = /^\(([\u4e00-\u9fff]+)\)/.exec(after);
      if (hz && !/[가-힣]/.test(prevCh) && !m[1]) {
        out += WORDS[term] + '(' + term + '·' + hz[1] + ')';
        i += term.length + hz[0].length;
        continue;
      }
      var skip = /[가-힣]/.test(prevCh) ||               // 낱말 속 글자(열정인, 다정인)
        after.charAt(0) === '(' ||                          // 이미 바로 뒤에 괄호 설명
        (nb && nb.indexOf(after.charAt(0)) >= 0 && after.charAt(0) !== '') ||
        (term === '세운' && !seunOk(before, after)) ||
        (GANJI[term] && !ganjiOk(term, after));
      if (skip) { out += term; i += term.length; continue; }
      var easy = m[1] ? GODS[m[1]] + ' 모습' : WORDS[term];
      out += easy + '(' + term + ')';
      i += term.length;
      var fixed = fixParticle(easy, after);
      if (fixed !== after) { s = s.slice(0, i) + fixed; }
    }
    return out;
  }

  function text(s) {
    if (typeof s !== 'string' || !s) return s;
    if (!/[가-힣]/.test(s)) return s;
    return glossPlain(s);
  }

  var SKIP = 'script,style,input,select,option,textarea,.glyph,.reading,[data-no-gloss]';
  // DOM 글자 마디를 모두 풀이한다(바뀐 곳만 쓴다)
  function node(el) {
    if (!el || !root.document) return;
    var walker = root.document.createTreeWalker(el, 4 /* SHOW_TEXT */, null);
    var list = [], n;
    while ((n = walker.nextNode())) list.push(n);
    list.forEach(function (t) {
      var p = t.parentElement;
      if (p && p.closest && p.closest(SKIP)) return;
      var v = t.nodeValue, g = text(v);
      if (g !== v) t.nodeValue = g;
    });
  }

  App.gloss = { text: text, node: node, WORDS: WORDS, GODS: GODS };
})(globalThis);
