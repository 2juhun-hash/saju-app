/* report.js — 지침의 9개 섹션 보고서(무료 기본 풀이). 문장은 초등학생 눈높이 해요체, 40자 이내.
   블록의 readingId는 AI 풀이가 같은 칸을 대신 쓸 때의 ID다. 표·기호·안내는 항상 앱이 만든다. */
(function (root) {
  'use strict';
  var App = root.SajuApp || (root.SajuApp = {});
  var D = App.data, S = App.saju, AN = App.analysis, I = App.interpret;

  var EL = ['나무(목)', '불(화)', '흙(토)', '쇠(금)', '물(수)'];
  var ELS = ['나무', '불', '흙', '쇠', '물'];
  var SLOT = { year: '해 기둥', month: '달 기둥', day: '날 기둥', hour: '시 기둥' };
  var SLOT_SHORT = { year: '해', month: '달', day: '날', hour: '시' };
  var SCOPE = { decade: '10년 흐름', year: '올해', month: '이달' };
  var GROUP_EASY = ['나와 닮은 기운(비겁)', '내가 펼치는 기운(식상)', '내가 다루는 기운(재성)', '나를 다잡는 기운(관성)', '나를 돕는 기운(인성)'];
  var KIND_EASY = {
    stemHap: '윗글자끼리 손을 잡아요(천간합)', stemChung: '윗글자끼리 부딪혀요(천간충)',
    sixHap: '아랫글자가 손을 잡아요(육합)', triad: '세 글자가 한편이 돼요(삼합)', direction: '같은 계절 글자가 모여요(방합)',
    chung: '아랫글자가 부딪혀요(충)', hyeong: '아랫글자가 서로 긁혀요(형)', pa: '아랫글자에 틈이 생겨요(파)', hae: '아랫글자가 서운해해요(해)'
  };
  var KIND_MEAN = {
    stemHap: '서로 어울려 힘을 모으기 쉬워요.', sixHap: '서로 어울려 힘을 모으기 쉬워요.', triad: '한 가지 기운이 크게 모여요.',
    direction: '한 가지 기운이 크게 모여요.', stemChung: '생각이 부딪혀 변화가 생기기 쉬워요.', chung: '부딪히며 변화가 생기기 쉬워요.',
    hyeong: '작은 다툼을 조심하면 좋아요.', pa: '약속을 한 번 더 확인하면 좋아요.', hae: '서운한 마음은 말로 풀어 봐요.'
  };
  var STAR_EASY = {
    yeokma: ['움직임 별(역마)', '여기저기 다니며 배우는 힘이에요.'], dohwa: ['매력 별(도화)', '사람을 끄는 매력을 뜻해요.'],
    hwagae: ['생각 별(화개)', '깊이 생각하고 몰두하는 힘이에요.'], yangin: ['밀고 나가는 별(양인)', '세게 밀고 나가는 힘이에요.'],
    guiin: ['도움 별(천을귀인)', '도와주는 사람을 만나는 표시예요.'], munchang: ['공부 별(문창)', '배우고 글 쓰는 재주를 뜻해요.']
  };
  var LEVEL_WORD = { strong: '힘이 넉넉한', weak: '힘이 여린', balanced: '힘이 알맞은' };
  var LEVEL_TERM = { strong: '신강', weak: '신약', balanced: '중화' };
  var SYMBOL = { up: '▲', flat: '●', down: '▼' };
  var SYMBOL_WORD = { up: '▲ 올라감(상승)', flat: '● 비슷함(평탄)', down: '▼ 내려감(하강)' };
  var FIT = { good: '✅ 도움', bad: '❌ 줄일 쪽', neutral: '⚠️ 보통' };
  var FIT_WORD = { good: '도움 기운', bad: '줄일 기운', neutral: '보통 기운' };
  var STATUS = { none: '🟡 없음', low: '🟡 적음', normal: '🟢 알맞음', high: '🟡 많음' };
  var GROUP_STYLE = ['스스로 맡아 이끄는 일이 잘 맞아요.', '만들고 표현하는 일이 잘 맞아요.', '계획하고 꾸리는 일이 잘 맞아요.',
    '규칙과 책임이 있는 일이 잘 맞아요.', '배우고 알려 주는 일이 잘 맞아요.'];
  var GROUP_JOBS = ['예를 들면 모둠장이나 운동부 주장이에요.', '예를 들면 그림, 글쓰기, 요리예요.', '예를 들면 가게 꾸리기나 물건 관리예요.',
    '예를 들면 선생님처럼 질서를 지키는 일이에요.', '예를 들면 연구, 상담, 책과 가까운 일이에요.'];
  var KIND_VERB = {
    stemHap: '손을 잡아요', sixHap: '손을 잡아요', triad: '한편이 돼요', direction: '한편이 돼요',
    stemChung: '부딪혀요', chung: '부딪혀요', hyeong: '서로 긁혀요', pa: '틈이 생겨요', hae: '서로 서운한 사이예요'
  };
  var USEFUL_WORK = ['친구와 함께하는 일이 힘이 돼요.', '생각을 밖으로 꺼내는 일이 좋아요.', '결과가 눈에 보이는 일이 좋아요.',
    '차례와 약속이 분명한 일이 좋아요.', '꾸준히 배우는 자리가 좋아요.'];
  var GROUP_KEY = ['협력', '표현', '돈 관리', '역할', '배움'];
  var AREA_WORK = ['친구와 힘을 합치면 일이 잘 풀려요.', '내 생각을 보여 줄 기회가 늘어요.', '계획한 일이 손에 잡히기 쉬워요.',
    '맡은 역할과 책임이 커질 수 있어요.', '새로 배우고 익히기 좋은 때예요.'];
  var MONTH_TIP = {
    up: ['친구와 함께 새 일을 시작해 봐요.', '하고 싶던 발표나 작품에 도전해 봐요.', '작은 목표를 세워 하나씩 이뤄 봐요.',
      '맡은 일을 끝까지 해내며 믿음을 쌓아요.', '새 책이나 수업을 시작하기 좋아요.'],
    flat: ['친구와 차근차근 손발을 맞춰요.', '하던 취미를 꾸준히 이어 가요.', '용돈 기입장을 꾸준히 적어 봐요.',
      '약속과 규칙을 평소처럼 지켜요.', '복습하며 배운 것을 다져요.'],
    down: ['혼자 다 하려 말고 도움을 청해요.', '말하기 전에 한 번 더 생각해요.', '쓰기 전에 꼭 필요한지 따져 봐요.',
      '무리한 약속은 줄이고 쉬어 가요.', '욕심내지 말고 쉬운 것부터 해요.']
  };
  var ROUTINE_HIGH = ['나무가 많으면 쉬지 않고 달리기 쉬워요.', '불이 많으면 늦게 자기 쉬워요.', '흙이 많으면 몸이 무거워지기 쉬워요.',
    '쇠가 많으면 몸이 뻣뻣해지기 쉬워요.', '물이 많으면 생각이 많아 잠이 늦어요.'];
  var ROUTINE_TIP = ['쭉쭉 늘리는 체조를 해 봐요.', '잠자는 시간을 일정하게 지켜요.', '밥 먹고 가볍게 걸어 봐요.',
    '어깨를 돌리며 몸을 풀어 줘요.', '잠들기 전 화면을 끄고 쉬어요.'];
  var DISCLAIMER = ['이 풀이는 사주를 보는 한 가지 방법이에요.', '삶의 선택은 내 판단과 노력이 가장 중요해요.'];

  /* ---------- 글자 도우미 ---------- */
  function jong(w) { var c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3) ? ((c - 0xAC00) % 28) : 0; }
  function j(w, a, b) { return w + (jong(w) ? a : b); }
  function ieyo(w) { return pj(w, '이에요', '예요'); }
  function pil(p) { return D.STEMS_KO[p.stemIndex] + D.BRANCHES_KO[p.branchIndex]; }
  function pilHz(p) { return pil(p) + '(' + D.STEMS[p.stemIndex] + D.BRANCHES[p.branchIndex] + ')'; }
  function stemHz(s) { return D.STEMS_KO[s] + '(' + D.STEMS[s] + ')'; }
  function branchHz(b) { return D.BRANCHES_KO[b] + '(' + D.BRANCHES[b] + ')'; }
  // 괄호로 끝나는 말 뒤 조사: 괄호 앞 한글 받침 기준
  function pj(w, a, b) { var base = w.replace(/\([^()]*\)$/, ''); return w + (jong(base) ? a : b); }
  function elOf(i) { return EL[i] + ' 기운'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function md(t) { return t.month + '/' + t.day; }
  function hm(f) { return f.hour + '시 ' + f.minute + '분'; }

  function patName(x) { return x === '비겁 구조' ? '친구 기운(비겁) 구조' : x; }
  function fitPair(a, b) {
    return a === b ? '윗글자와 아랫글자 모두 ' + FIT_WORD[a] + '이에요.' : '윗글자는 ' + FIT_WORD[a] + ', 아랫글자는 ' + FIT_WORD[b] + '이에요.';
  }
  function godEasy(g) { return I.EASY_GOD[g.index].short + '(' + g.name + ')'; }
  function textBlock(readingId, sentences, title) { return { type: 'text', readingId: readingId, title: title || '', sentences: sentences }; }
  function card(readingId, title, sentences, summary, keywords, action) {
    return { type: 'card', readingId: readingId, title: title, sentences: sentences, summary: summary, keywords: keywords, action: action };
  }
  function table(caption, head, rows, note) { return { type: 'table', caption: caption, head: head, rows: rows, note: note || '' }; }

  function relSlots(r) {
    return r.members.map(function (m) { return m.scope === 'natal' ? SLOT_SHORT[m.slot] : SCOPE[m.scope]; });
  }
  function relSentence(r) {
    var names = relSlots(r);
    var who = names.length === 2 ? j(names[0], '과', '와') + ' ' + names[1] : names.join('·');
    return who + ': ' + KIND_EASY[r.kind] + '.';
  }

  /* ---------- 1. 원국 총괄 ---------- */
  function chartSection(ctx) {
    var c = ctx.cand, ch = c.chart, ds = ch.day.stemIndex, res = ctx.res, n = ctx.natal;
    var keys = ['hour', 'day', 'month', 'year'].filter(function (k) { return ch[k]; });
    var head = [''].concat(keys.map(function (k) { return SLOT[k]; }));
    var rows = [
      ['윗글자(천간)'].concat(keys.map(function (k) { return stemHz(ch[k].stemIndex); })),
      ['윗글자 역할(십신)'].concat(keys.map(function (k) { return k === 'day' ? '나(일간)' : S.getTenGod(ds, ch[k].stemIndex).name; })),
      ['아랫글자(지지)'].concat(keys.map(function (k) { return branchHz(ch[k].branchIndex); })),
      ['아랫글자 역할(십신)'].concat(keys.map(function (k) { return S.getTenGod(ds, D.HIDDEN_STEMS[ch[k].branchIndex][0]).name; })),
      ['숨은 글자(지장간)'].concat(keys.map(function (k) {
        return D.HIDDEN_STEMS[ch[k].branchIndex].map(function (s) { return D.STEMS_KO[s] + '(' + D.STEMS[s] + ') ' + S.getTenGod(ds, s).name; }).join('\n');
      }))
    ];
    var blocks = [table('네 기둥 한눈에 보기', head, rows)];

    var dw = c.daewoon, dRows = dw.items.map(function (it) {
      var sc = AN.pillarScore(n.useful, it.pillar);
      return [it.k + '번째', pilHz(it.pillar), it.startAge === null ? '미정' : it.startAge + '~' + it.endAge + '세',
        it.startKoreanAge === null ? '미정' : it.startKoreanAge + '~' + it.endKoreanAge + '세', SYMBOL_WORD[AN.symbolOf(sc)]];
    });
    blocks.push(table('10년마다 바뀌는 흐름(대운)', ['차례', '간지', '만 나이', '한국 나이', '흐름'], dRows,
      '흐름 기호는 가장 필요한 기운(용신)과 견준 결과예요.'));

    var s = [], a = c.applied, st = res.settings, cmpRows = [], hourRows = [];
    if (!ch.hour) s.push('태어난 시각을 몰라 세 기둥으로만 봤어요.');
    else if (st.longitudeCorrection) s.push('태어난 곳의 경도로 시각을 고쳐 계산했어요.');
    else if (a && a.standardShiftMin) {
      s.push(AN.STANDARDS.time);
      var m = Math.abs(a.standardShiftMin);
      s.push(a.standardShiftMin > 0 ? '그때 시계에 ' + m + '분을 더해 맞췄어요.' : '그때 시계에서 ' + m + '분을 빼서 맞췄어요.');
    } else if (res.place.zone === D.KR_ZONE && st.kstStandard) s.push(AN.STANDARDS.time);
    else if (res.place.zone === D.KR_ZONE) s.push('그때 한국 시계(서머타임 포함)를 그대로 썼어요.');
    else s.push('태어난 곳의 그때 시각을 그대로 썼어요.');
    if (ch.hour) s.push(st.ziMode === 'sameDay' ? AN.STANDARDS.zi : '밤 11시에 날이 바뀌는 방식(정자시)을 썼어요.');
    s.push(AN.STANDARDS.term);
    (c.termComparisons || []).forEach(function (tc) {
      var f = ctx.clockOf(tc.term.utcMs);
      s.push('태어난 때가 ' + tc.term.nameKo + ' 시각과 하루 안쪽이에요.');
      s.push(pj(tc.term.nameKo, '은', '는') + ' ' + f.month + '월 ' + f.day + '일 ' + hm(f) + '이에요.');
      var p = tc[tc.adopted], secs = Math.round(Math.abs(tc.deltaMs) / 1000);
      var gap = [[Math.floor(secs / 3600), '시간'], [Math.floor(secs % 3600 / 60), '분'], [secs % 60, '초']]
        .filter(function (x, i, arr) { return x[0] > 0 || (i === 1 && arr[0][0] > 0 && arr[2][0] > 0); })
        .map(function (x) { return x[0] + x[1]; }).join(' ');
      if (secs === 0) s.push(tc.term.nameKo + ' 시각과 같은 때에 태어났어요.');
      else s.push(tc.term.nameKo + '보다 ' + gap + ' ' + (tc.adopted === 'after' ? '뒤에 태어났어요.' : '앞서 태어났어요.'));
      s.push('그래서 달 기둥은 ' + ieyo(pil(p.month)) + '.');
      cmpRows.push([tc.term.nameKo + ' 전', pilHz(tc.before.year), pilHz(tc.before.month), tc.adopted === 'before' ? '✅ 고름' : '']);
      cmpRows.push([tc.term.nameKo + ' 뒤', pilHz(tc.after.year), pilHz(tc.after.month), tc.adopted === 'after' ? '✅ 고름' : '']);
    });
    if (c.hourBoundary) {
      var alt = c.hourBoundary.alternate;
      s.push('태어난 시각이 두 시 사이 경계에 가까워요.');
      s.push('그래서 이웃 시 ' + pj(pilHz(alt.hour), '도', '도') + ' 함께 살펴봤어요.');
      if (alt.day.cycleIndex !== ch.day.cycleIndex) s.push('이웃 시로 보면 날 글자도 바뀌어 풀이가 달라져요.');
      hourRows.push(['고른 시', pilHz(ch.day), pilHz(ch.hour), '✅ 고름']);
      hourRows.push(['이웃 시', pilHz(alt.day), pilHz(alt.hour), '비교로만 봄']);
    }
    if (c.verification) s.push(c.verification.ok ? '날 기둥은 기준 날짜로 한 번 더 확인했어요.' : '날 기둥 확인이 맞지 않아 다시 봐야 해요.');
    s.push(dw.forward ? '10년 흐름은 앞으로 흘러가요(순행).' : '10년 흐름은 거꾸로 흘러가요(역행).');
    s.push((ch.year.stemIndex % 2 === 0 ? '양' : '음') + '의 해에 태어난 ' + (res.sex === 'male' ? '남자' : '여자') + '라서 그래요.');
    if (dw.startAge === null) s.push('시각을 몰라 흐름 시작 나이는 정하지 않았어요.');
    else {
      s.push('가까운 절기까지 ' + dw.days + '일이라 3으로 나눴어요.');
      s.push('나머지가 하루면 버리고 이틀이면 1년으로 쳐요.');
      s.push('그래서 만 ' + dw.startAge + '살(한국 나이 ' + (dw.startAge + 1) + '살)에 시작해요.');
    }
    if (cmpRows.length) blocks.push(table('절기 경계 비교', ['경우', '해 기둥', '달 기둥', ''], cmpRows, '절기 시각 앞뒤로 해·달 기둥이 바뀌어요.'));
    if (hourRows.length) blocks.push(table('시 경계 비교', ['경우', '날 기둥', '시 기둥', ''], hourRows, '시가 바뀌는 때 앞뒤 30분은 두 시를 함께 봐요.'));
    blocks.push(textBlock('chart', s, '어떻게 계산했나요'));
    var img = I.EASY_STEM[ds].image;
    return { id: 'chart', no: 1, title: '사주 원국 총괄표', lead: '나를 나타내는 글자는 ' + stemHz(ds) + ', ' + ieyo(img) + '.', blocks: blocks };
  }

  /* ---------- 2. 오행 분포 ---------- */
  function elementSection(ctx) {
    var t = ctx.natal.elements;
    var rows = t.rows.map(function (r) {
      return [EL[r.element], r.count + '개', Math.round(r.ratio * 100) + '%', r.hidden + '개', STATUS[r.status]];
    });
    var blocks = [table('다섯 기운 나눠 보기', ['기운', '겉글자', '비율', '숨은 글자', '판단'], rows,
      '겉글자 ' + t.total + '개(윗글자와 아랫글자의 대표 글자) 기준이에요. 숨은 글자는 참고로만 셌어요.')];
    var s = ['겉에 보이는 글자 ' + t.total + '개로 다섯 기운을 셌어요.'];
    var high = t.rows.filter(function (r) { return r.status === 'high'; });
    var none = t.rows.filter(function (r) { return r.status === 'none'; });
    var low = t.rows.filter(function (r) { return r.status === 'low'; });
    high.forEach(function (r) { s.push(ELS[r.element] + ' 기운이 ' + r.count + '개로 많은 편이에요.'); s.push(I.EASY_EL[r.element].high[0]); });
    none.forEach(function (r) {
      s.push(ELS[r.element] + ' 기운은 겉글자에 없어요.');
      if (r.hidden) s.push('대신 숨은 글자에 ' + r.hidden + '개 들어 있어요.');
      s.push(I.EASY_EL[r.element].low[0]);
    });
    low.forEach(function (r) { s.push(ELS[r.element] + ' 기운은 ' + r.count + '개로 적은 편이에요.'); });
    if (!high.length && !none.length) s.push('다섯 기운이 비교적 고르게 퍼져 있어요.');
    if (none.length) s.push(I.EASY_EL[none[0].element].tipLow[0]);
    else if (high.length) s.push(I.EASY_EL[high[0].element].tipHigh[0]);
    blocks.push(textBlock('elements', s));
    var lead = high.length ? high.map(function (r) { return ELS[r.element]; }).join('·') + ' 기운이 많은 사주' :
      none.length ? none.map(function (r) { return ELS[r.element]; }).join('·') + ' 기운이 비어 있는 사주' : '다섯 기운이 비교적 고른 사주';
    return { id: 'elements', no: 2, title: '오행 분포표', lead: lead + '예요.', blocks: blocks };
  }

  /* ---------- 3. 일간 강약 + 신살·합충 ---------- */
  function strengthSection(ctx) {
    var c = ctx.cand, ch = c.chart, st = ctx.natal.strength, p = st.parts, ds = ch.day.stemIndex;
    var rows = [
      ['달의 힘(득령)', String(p.ryeong), p.ryeongState === 'gain' ? '얻음' : p.ryeongState === 'lose' ? '못 얻음' : '반쯤'],
      ['뿌리(득지)', String(p.ji), p.ji >= 2 ? '튼튼' : p.ji === 1 ? '조금' : '약함'],
      ['둘레 도움(득세)', String(p.se), p.se > 0 ? '돕는 쪽이 많음' : p.se < 0 ? '빼는 쪽이 많음' : '반반'],
      ['합계', st.score === null ? st.scoreMin + '~' + st.scoreMax : String(st.score), { strong: '넉넉함(신강)', weak: '여림(신약)', balanced: '알맞음(중화)' }[st.level] + (st.uncertain ? '\n시각에 따라 달라짐' : '')]
    ];
    var blocks = [table('나를 받쳐 주는 힘 점수', ['살펴본 것', '점수', '뜻'], rows, '4점 이상은 넉넉함(신강), −4점 이하는 여림(신약)이에요. 그 사이는 알맞음(중화)이에요.')];
    var s = [];
    s.push('태어난 달 글자는 ' + ieyo(branchHz(ch.month.branchIndex)) + '.');
    s.push(p.monthSign > 0 ? '이 달 기운은 나를 도와줘요.' : '이 달 기운은 내 힘을 빼는 쪽이에요.');
    s.push('절기 지나 ' + (st.saryeong.days + 1) + '일째라 ' + pj(stemHz(st.saryeong.stemIndex), '이', '가') + ' 달을 맡았어요(사령).');
    s.push(p.ryeongState === 'gain' ? '그래서 달의 힘을 얻었어요(득령).' : p.ryeongState === 'lose' ? '그래서 달의 힘은 얻지 못했어요(실령).' : '그래서 달의 힘은 반쯤 얻은 셈이에요.');
    s.push(ch.hour ? '날·시 아랫글자 뿌리는 ' + (p.ji >= 2 ? '튼튼해요(득지).' : p.ji === 1 ? '조금 있어요(득지).' : '약한 편이에요(득지).')
      : '날 아랫글자 뿌리는 ' + (p.ji >= 2 ? '튼튼해요(득지).' : p.ji === 1 ? '조금 있어요(득지).' : '약한 편이에요(득지).'));
    var plus = p.allies.filter(function (x) { return x.value > 0; }).length;
    s.push('둘레 글자 중 돕는 글자는 ' + plus + '개, 빼는 글자는 ' + (p.allies.length - plus) + '개예요(득세).');
    s.push('모두 더하면 ' + LEVEL_WORD[st.level] + ' 편이에요(' + LEVEL_TERM[st.level] + ').');
    if (st.uncertain) s.push('시각에 따라 힘의 세기가 달라질 수 있어요.');
    else if (st.score !== null && Math.abs(st.score) === 3) s.push('경계에 가까워 양쪽으로 볼 수도 있어요.');
    s.push(AN.STANDARDS.strength);
    blocks.push(textBlock('strength', s, '힘의 세기는 이렇게 봤어요'));

    var r = [];
    var stars = ctx.natal.stars;
    var BASE = { year: '해 아랫글자', day: '날 아랫글자', dayStem: '날 윗글자(일간)' };
    if (stars.length) blocks.push(table('별(신살)', ['별', '자리', '기준'], stars.map(function (x) {
      return [STAR_EASY[x.id][0], SLOT[x.slot] + ' ' + branchHz(x.branchIndex), x.bases.map(function (b) { return BASE[b]; }).join(', ')];
    })));
    if (!stars.length) r.push('눈에 띄는 별(신살)은 보이지 않아요.');
    stars.slice(0, 4).forEach(function (x) {
      r.push(SLOT[x.slot] + ' 아랫글자에 ' + pj(STAR_EASY[x.id][0], '이', '가') + ' 있어요.');
      r.push(STAR_EASY[x.id][1]);
    });
    var rels = ctx.natal.relations;
    if (!rels.length) r.push('서로 부딪히거나 손잡는 글자는 없어요.');
    rels.slice(0, 5).forEach(function (x) {
      r.push(relSentence(x));
      if (x.element !== null) r.push(x.state === 'transformed' ? '손잡아 ' + ELS[x.element] + ' 기운으로 바뀌어요(합화).' : '손만 잡고 기운은 그대로예요(합거).');
      else r.push(KIND_MEAN[x.kind]);
    });
    if (rels.some(function (x) { return x.element !== null; })) r.push(AN.STANDARDS.hehua);
    blocks.push(textBlock('relations', r, '별(신살)과 글자 사이 관계'));
    if (rels.length) blocks.splice(1, 0, table('글자 사이 관계(합충형파해)', ['자리', '관계', '결과'], rels.map(function (x) {
      return [relSlots(x).join('·'), x.kind === 'hae' ? '해(서운함)' : x.name, x.element === null ? '-' : (x.state === 'transformed' ? j(ELS[x.element], '으로', '로') + ' 바뀜' : '묶이기만 함')];
    })));
    return { id: 'strength', no: 3, title: '일간 강약 분석', lead: '나를 나타내는 ' + pj(stemHz(ds), '은', '는') + ' ' + LEVEL_WORD[st.level] + ' 편이에요.', blocks: blocks };
  }

  /* ---------- 4. 격국·용신 ---------- */
  var BROKEN = {
    monthChung: '달 글자가 부딪혀 뼈대가 조금 흔들려요.', stemChung: '드러난 글자가 부딪혀 힘이 줄어요.',
    hapGeo: '드러난 글자가 손만 잡고 묶였어요(합거).', sanggwanGyeongwan: '아이디어와 규칙 글자가 함께 있어 부딪혀요.'
  };
  var SPECIAL_NOTE = {
    untimed: '시각을 몰라 특별한 모습(격)은 정하지 않았어요.', notWeakEnough: '힘이 아주 약하지 않아 특별한 모습(격)은 아니에요.',
    hasRoot: '나를 돕는 뿌리가 있어 특별한 모습(격)은 아니에요.', noDominant: '한쪽으로 몰린 기운이 없어 특별한 모습(격)은 아니에요.'
  };
  function usefulSection(ctx) {
    var n = ctx.natal, pat = n.pattern, u = n.useful, st = n.strength;
    var s = [];
    s.push('달 글자 속 ' + pj(stemHz(pat.stemIndex), '이', '가') + (pat.transparent ? ' 겉으로 드러났어요.' : ' 중심 글자예요.'));
    s.push('그래서 사주의 뼈대(격국)는 ' + ieyo(patName(pat.name)) + '.');
    s.push(I.EASY_GOD[pat.tenGod.index].short + ' 모습이 사주의 중심이에요.');
    if (pat.ok) s.push('뼈대를 흔드는 글자는 보이지 않아요.');
    pat.broken.forEach(function (b) { s.push(BROKEN[b]); });
    if (pat.special) s.push(pat.special.id === 'hwa' ? '날 글자가 손잡아 기운이 바뀌었어요(화격).' : '한쪽 기운을 따라가는 사주예요(종격).');
    else s.push(SPECIAL_NOTE[pat.specialNote]);
    var blocks = [textBlock('pattern', s, '사주의 뼈대(격국)')];

    var rows = [
      ['가장 필요한 기운(용신)', EL[u.primary], '✅ 가장 먼저 챙길 기운'],
      ['돕는 기운(희신)', EL[u.joy], '✅ 용신을 살려 줘요'],
      ['줄일 기운(기신)', EL[u.avoid], '❌ 용신을 누르기 쉬워요'],
      ['줄일 기운을 돕는 기운(구신)', EL[u.assistAvoid], '⚠️ 너무 많으면 조심해요']
    ];
    if (u.alternate !== null) rows.splice(1, 0, ['다음 후보(대안 용신)', EL[u.alternate], '⚠️ 상황에 따라 써요']);
    if (u.climate) rows.push(['계절 보충(조후)', EL[u.climate.element], u.climate.applied ? '✅ 용신에 반영했어요' : '⚠️ 따로 챙기면 좋아요']);
    blocks.push(table('도움 기운과 줄일 기운', ['구분', '기운', '뜻'], rows));
    var w = [];
    w.push('가장 필요한 기운(용신)은 ' + ieyo(elOf(u.primary)) + '.');
    if (u.reasons.indexOf('special') >= 0) w.push('특별한 뼈대(격)라 많은 기운을 따라가요.');
    else w.push(st.level === 'strong' ? '힘이 넉넉해 기운을 써 주는 쪽이 좋아요.' : st.level === 'weak' ? '힘이 여려 나를 돕는 쪽이 좋아요.' : '힘이 알맞아 모자란 기운을 채워요.');
    if (u.reasons.indexOf('pattern') >= 0) w.push('뼈대(격국)를 살리는 기운이라 앞에 뒀어요.');
    if (u.climate) {
      if (u.climate.applied) w.push(u.climate.season === 'cold' ? '추운 달이라 따뜻한 기운을 챙겼어요(조후).' : '더운 달이라 시원한 기운을 챙겼어요(조후).');
      else w.push('계절로 보면 ' + ELS[u.climate.element] + ' 기운도 조금 필요해요(조후).');
    }
    if (u.alternate !== null) w.push('다음으로 ' + ELS[u.alternate] + ' 기운도 도움이 돼요.');
    w.push(ELS[u.joy] + ' 기운은 꼭 필요한 기운을 돕는 기운(희신)이에요.');
    w.push(ELS[u.avoid] + ' 기운은 조금 줄이면 좋아요(기신).');
    w.push(ELS[u.assistAvoid] + ' 기운은 줄일 기운을 거들어요(구신).');
    if (u.conditional) {
      w.push('시각에 따라 힘의 세기가 갈릴 수 있어요.');
      u.conditional.forEach(function (cu) { w.push(LEVEL_WORD[cu.level] + ' 쪽이면 ' + ELS[cu.primary] + ' 기운이 먼저예요.'); });
    }
    w.push(AN.STANDARDS.useful);
    blocks.push(textBlock('useful', w, '가장 필요한 기운(용신) 고르기'));
    return { id: 'useful', no: 4, title: '격국 및 용신', lead: '뼈대는 ' + patName(pat.name) + ', 가장 필요한 기운은 ' + ieyo(ELS[u.primary]) + '.', blocks: blocks };
  }

  /* ---------- 5. 종합 해석 ---------- */
  function surfaceGods(ch) {
    var ds = ch.day.stemIndex, out = [];
    ['year', 'month', 'day', 'hour'].forEach(function (k) {
      if (!ch[k]) return;
      if (k !== 'day') out.push({ slot: k, part: 'stem', god: S.getTenGod(ds, ch[k].stemIndex) });
      out.push({ slot: k, part: 'branch', god: S.getTenGod(ds, D.HIDDEN_STEMS[ch[k].branchIndex][0]) });
    });
    return out;
  }
  function lifeSection(ctx) {
    var c = ctx.cand, ch = c.chart, ds = ch.day.stemIndex, n = ctx.natal, st = I.EASY_STEM[ds], u = n.useful;
    var dE = D.STEM_ELEMENT[ds], top = I.rankTenGods(c.relations.counts)[0] || { index: 0, name: '비견' };
    var gods = surfaceGods(ch), blocks = [];

    blocks.push(card('character', '성격·기질', [
      '나를 나타내는 글자는 ' + ieyo(stemHz(ds)) + '.', ieyo(st.image) + '.', st.good[0], st.good[1],
      '자주 보이는 역할은 ' + ieyo(I.EASY_GOD[top.index].short + '(' + top.name + ')') + '.', I.EASY_GOD[top.index].say, st.care[0], st.care[1]
    ], st.good[0], ['#' + ELS[dE] + ' 기운', '#' + I.EASY_GOD[top.index].short, '#' + LEVEL_WORD[n.strength.level].replace('힘이 ', '힘 ')], st.care[1]));

    var pg = n.pattern.kind === 'bigyeop' ? 0 : Math.floor(n.pattern.tenGod.index / 2);
    blocks.push(card('work', '공부·일·적성', [
      '사주의 뼈대는 ' + ieyo(patName(n.pattern.name)) + '.', GROUP_STYLE[pg], GROUP_JOBS[pg],
      '도움 기운으로 보면 ' + USEFUL_WORK[u.group], st.study[0], st.study[1]
    ], GROUP_STYLE[pg], ['#' + GROUP_KEY[pg], '#' + ELS[u.primary] + ' 기운', '#' + patName(n.pattern.name)], st.fit[1] || st.fit[0]));

    var money = gods.filter(function (g) { return Math.floor(g.god.index / 2) === 2; });
    var mEl = (dE + 2) % 5, mFit = AN.elScore(u, mEl);
    var ms = [];
    if (money.length) {
      ms.push('돈을 다루는 기운(재성)이 ' + money.length + '개 보여요.');
      ms.push(uniq(money.map(function (g) { return SLOT_SHORT[g.slot]; })).join('·') + ' 기둥에 있어요.');
    } else ms.push('돈을 다루는 기운(재성)은 겉에 안 보여요.');
    ms.push(mFit > 0 ? '재성이 도움 기운이라 차근차근 모으기 좋아요.' : mFit < 0 ? '재성이 줄일 기운이라 쓰기 전에 따져 봐요.' : '재성은 보통 기운이라 꾸준함이 중요해요.');
    ms.push(n.strength.level === 'strong' ? '힘이 넉넉해 큰 계획도 잘 다룰 수 있어요.' : n.strength.level === 'weak' ? '힘이 여려 욕심보다 꾸준함이 좋아요.' : '작은 목표부터 차근차근 쌓아 가요.');
    ms.push('용돈 기입장을 쓰면 돈의 흐름이 보여요.');
    blocks.push(card('money', '돈 관리(재물운)', ms, ms[ms.length - 3], ['#재성 ' + money.length + '개', '#' + (mFit > 0 ? '모으기' : mFit < 0 ? '아껴 쓰기' : '꾸준함'), '#계획'],
      '이번 달 용돈 기입장을 써 봐요.'));

    var dayRels = n.relations.filter(function (r) { return r.members.some(function (m) { return m.slot === 'day'; }) && r.part === 'branch'; });
    var peers = gods.filter(function (g) { return Math.floor(g.god.index / 2) === 0; });
    var ls = ['날 아랫글자 ' + pj(branchHz(ch.day.branchIndex), '은', '는') + ' 가까운 사람 자리예요.'];
    if (dayRels.some(function (r) { return r.kind === 'chung' || r.kind === 'hyeong'; })) ls.push('이 자리가 부딪혀 마음을 자주 나누면 좋아요.');
    else if (dayRels.some(function (r) { return r.element !== null; })) ls.push('이 자리가 손을 잡아 정이 깊은 편이에요.');
    else ls.push('이 자리는 조용하고 안정된 편이에요.');
    ls.push('나와 닮은 친구 기운(비겁)' + (peers.length ? '이 ' + peers.length + '개 보여요.' : '은 겉에 안 보여요.'));
    ls.push(peers.length >= 2 ? '닮은 친구 기운이 많아 함께 힘을 내요.' : '친구 기운이 적어 먼저 다가가면 좋아요.');
    if (n.stars.some(function (x) { return x.id === 'dohwa'; })) ls.push('매력 별(도화)이 있어 사람을 잘 끌어요.');
    ls.push(st.people[0]);
    blocks.push(card('relationship', '마음과 사람 사이(애정·대인운)', ls, ls[1], ['#가까운 사람', '#' + (peers.length >= 2 ? '함께' : '다가가기'), '#대화'],
      st.people[st.people.length - 1]));

    var t = n.elements.rows, high = t.filter(function (r) { return r.status === 'high'; }), none = t.filter(function (r) { return r.status === 'none'; });
    var rs = ['생활 리듬으로만 살펴보는 흐름이에요.'];
    high.forEach(function (r) { rs.push(ROUTINE_HIGH[r.element]); rs.push(ROUTINE_TIP[r.element]); });
    none.forEach(function (r) { rs.push(ELS[r.element] + ' 기운이 비어 있어 ' + I.EASY_EL[r.element].tipLow[0]); });
    t.filter(function (r) { return r.status === 'low'; }).forEach(function (r) { rs.push(ELS[r.element] + ' 기운이 적어 ' + I.EASY_EL[r.element].tipLow[0]); });
    rs.push(n.strength.level === 'strong' ? '힘이 넘칠 땐 쉬는 시간을 꼭 넣어요.' : n.strength.level === 'weak' ? '힘이 여릴 땐 잠과 밥을 먼저 챙겨요.' : '잠과 밥, 운동의 균형을 지켜요.');
    rs.push('몸이 불편하면 어른과 의사 선생님께 꼭 말해요.');
    rs = rs.filter(function (x) { return x.length <= 40; });
    var rAction = high.length ? ROUTINE_TIP[high[0].element] : '매일 같은 시간에 자고 일어나요.';
    blocks.push(card('routine', '몸과 생활 리듬(건강 흐름)', rs, rs[1] || rs[0], ['#생활 리듬', '#쉼', '#' + LEVEL_WORD[n.strength.level].replace('힘이 ', '힘 ')], rAction));

    blocks.push(decadeBlock(ctx));
    return { id: 'life', no: 5, title: '종합 해석', lead: st.image + ', ' + I.EASY_GOD[top.index].short + ' 모습이 돋보여요.', blocks: blocks };
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function decadeBlock(ctx) {
    var f = ctx.flow, s = [];
    var firstLine = f.firstDecadeAge === 0 ? '태어나면서 첫 10년 흐름이 시작돼요.' : '올해 생일 무렵 첫 10년 흐름이 시작돼요.';
    if (!f.decade && f.firstDecadeStartsThisYear) s.push(firstLine);
    else if (!f.decade) s.push({
      untimed: '시각을 몰라 지금 몇 번째 흐름인지 정하지 않았어요.',
      unborn: '아직 태어나기 전이라 10년 흐름은 없어요.',
      before: '첫 10년 흐름은 ' + f.firstDecadeYear + '년쯤 시작해요.',
      after: '10년 흐름 표가 끝난 뒤의 해예요.'
    }[f.decadeStatus]);
    else {
      var d = f.decade;
      s.push('지금은 ' + pilHz(d.item.pillar) + ' 10년 흐름이에요.');
      s.push(d.symbol === 'up' ? '도움 기운이 많아 힘이 붙는 때예요. ▲' : d.symbol === 'down' ? '쉬어 가며 다지는 때예요. ▼' : '고르게 흘러가는 때예요. ●');
      s.push(fitPair(fitOf(ctx, D.STEM_ELEMENT[d.item.pillar.stemIndex]), fitOf(ctx, D.BRANCH_ELEMENT[d.item.pillar.branchIndex])));
      if (f.nextDecade) {
        s.push(f.nextDecade.startYear + '년쯤 ' + pil(f.nextDecade.item.pillar) + ' 흐름으로 바뀌어요. ' + SYMBOL[f.nextDecade.symbol]);
        if (f.nextDecade.startYear - ctx.year <= 2) s.push('바뀌는 때 앞뒤 1~2년은 변화가 많을 수 있어요.');
      }
      if (f.firstDecadeStartsThisYear) s.push(firstLine);
      else if (d.changesThisYear) s.push('올해 생일 무렵 10년 흐름이 바뀌어요.');
    }
    return card('decades', '10년 흐름(대운)', s, s[1] || s[0], ['#대운', '#' + (f.decade ? SYMBOL_WORD[f.decade.symbol].slice(2).replace(/\(.*\)/, "") : '미정'), '#변화'],
      '바뀌는 때엔 큰 결정을 천천히 해요.');
  }
  function fitOf(ctx, el) { var v = AN.elScore(ctx.natal.useful, el); return v > 0 ? 'good' : v < 0 ? 'bad' : 'neutral'; }

  /* ---------- 6. 세운 ---------- */
  function yearSection(ctx) {
    var a = ctx.flow.annual, yp = a.pillar, ch = ctx.cand.chart, ds = ch.day.stemIndex, Y = a.year;
    function relCell(list) { return list.length ? uniq(list.map(function (r) { return (KIND_VERB[r.kind] ? KIND_VERB[r.kind] + '(' + r.name + ')' : r.name) + (r.members.length > 2 ? '(' + relSlots(r).join('·') + ')' : ''); })).join('\n') : '-'; }
    var rows = ['year', 'month', 'day', 'hour'].map(function (k) {
      var pp = a.perPillar.filter(function (x) { return x.slot === k; })[0];
      if (!pp) return [SLOT[k], '시각 모름', '시각 모름'];
      return [SLOT[k] + ' ' + pil(ch[k]), relCell(pp.relations.filter(function (r) { return r.part === 'stem'; })), relCell(pp.relations.filter(function (r) { return r.part === 'branch'; }))];
    });
    if (a.decadeRelations.length) rows.push(['10년 흐름', relCell(a.decadeRelations.filter(function (r) { return r.part === 'stem'; })), relCell(a.decadeRelations.filter(function (r) { return r.part === 'branch'; }))]);
    var blocks = [table(Y + '년 ' + j(pil(yp), '과', '와') + ' 내 기둥', ['내 기둥', '윗글자 관계', '아랫글자 관계'], rows, '올해 기운(세운)은 입춘 시각부터 바뀌어요.')];
    var g = Math.floor(a.stemGod.index / 2), s = [];
    s.push(Y + '년은 ' + pj(pilHz(yp), '의', '의') + ' 해예요.');
    s.push('해는 입춘부터 바뀌니 그 전은 지난해 기운이에요.');
    s.push('윗글자 ' + pj(stemHz(yp.stemIndex), '은', '는') + ' 나에게 ' + ieyo(godEasy(a.stemGod)) + '.');
    s.push(fitPair(a.stemFit, a.branchFit));
    a.perPillar.forEach(function (pp) {
      pp.relations.slice(0, 1).forEach(function (r) { s.push('내 ' + SLOT_SHORT[pp.slot] + ' 기둥과 ' + KIND_VERB[r.kind] + '(' + r.name + ').'); });
    });
    a.decadeRelations.slice(0, 2).forEach(function (r) { s.push('10년 흐름과도 ' + KIND_VERB[r.kind] + '(' + r.name + ').'); });
    blocks.push(textBlock('year-' + Y, s, '올해 기운과 내 사주'));

    var mFit = fitOf(ctx, (D.STEM_ELEMENT[ds] + 2) % 5);
    var dayR = a.relations.filter(function (r) { return r.part === 'branch' && r.members.some(function (m) { return m.scope === 'natal' && m.slot === 'day'; }); });
    var areas = [
      '공부·일: ' + AREA_WORK[g],
      '돈 관리: ' + (mFit === 'good' ? '계획대로 차곡차곡 쌓기 좋아요.' : mFit === 'bad' ? '쓰기 전에 한 번 더 생각해요.' : '평소처럼 꾸준히 하면 돼요.'),
      '사람 사이: ' + (dayR.some(function (r) { return r.kind === 'chung' || r.kind === 'hyeong'; }) ? '가까울수록 말을 부드럽게 해요.' :
        dayR.some(function (r) { return r.element !== null; }) ? '가까운 사람과 마음이 잘 통해요.' : '평소처럼 편안할 수 있어요.'),
      '생활 리듬: ' + (a.symbol === 'down' ? '바쁠수록 잠과 쉼을 먼저 챙겨요.' : '꾸준한 운동이 힘을 더해 줘요.')
    ];
    var sum = a.symbol === 'up' ? '올해는 힘이 붙는 해예요. 🟢' : a.symbol === 'down' ? '올해는 쉬어 가며 다지는 해예요. 🟡' : '올해는 고르게 흘러가는 해예요. 🟢';
    blocks.push(card('year-areas', '영역별로 보면', areas, sum,
      ['#' + GROUP_KEY[g], '#' + SYMBOL_WORD[a.symbol].slice(2).replace(/\(.*\)/, ""), '#' + ELS[D.STEM_ELEMENT[yp.stemIndex]] + ' 기운'], MONTH_TIP[a.symbol][g]));
    return { id: 'year', no: 6, title: Y + '년 세운 분석', lead: sum.replace(/ [🟢🟡]$/u, ''), blocks: blocks };
  }

  /* ---------- 7. 월운 ---------- */
  function monthSection(ctx) {
    var f = ctx.flow, Y = f.annual.year, ch = ctx.cand.chart;
    var rows = f.months.map(function (m) {
      return [D.BRANCHES_KO[m.pillar.branchIndex] + '월(' + m.term.nameKo + ')', md(m.term) + '~' + md(m.endTerm), pilHz(m.pillar),
        SYMBOL_WORD[m.symbol], '#' + m.area, MONTH_TIP[m.symbol][m.group]];
    });
    var note = '기간은 절기 시각 기준이고 끝날은 다음 절기 직전까지예요. 양력 1월 초는 지난해 자월·축월 기운이에요.';
    var hl = '베스트 타이밍: ' + (f.best ? D.BRANCHES_KO[f.best.pillar.branchIndex] + '월 ▲' : '뚜렷한 달 없음') +
      ' / 주의 시기: ' + (f.caution ? D.BRANCHES_KO[f.caution.pillar.branchIndex] + '월 ▼' : '뚜렷한 달 없음');
    var blocks = [table(Y + '년 12달 한눈에 보기', ['달(절기)', '양력 기간', '간지', '흐름', '키워드', '한줄 조언'], rows, note + ' ' + hl)];
    f.months.forEach(function (m, i) {
      var s = [];
      s.push(m.term.nameKo + '부터 ' + pj(pilHz(m.pillar), '의', '의') + ' 달이에요. ' + SYMBOL[m.symbol]);
      s.push(m.area + ' 기운이 커지는 달이에요(' + m.stemGod.name + ').');
      if (m.weakened.length) s.push('내 ' + SLOT_SHORT[m.weakened[0].slot] + ' 기둥과 부딪혀 ' + godEasy(m.weakened[0].god) + ' 힘이 줄 수 있어요.');
      else s.push(fitPair(m.stemFit, m.branchFit));
      var other = m.relations.filter(function (r) { return r.members.some(function (x) { return x.scope === 'year' || x.scope === 'decade'; }); })[0];
      if (m.decadeChange) s.push('이 달 생일 무렵 10년 흐름이 바뀌어요.');
      if (other) s.push((other.members.some(function (x) { return x.scope === 'decade'; }) ? '10년 흐름' : '올해 기운') + '과 ' + KIND_VERB[other.kind] + '(' + other.name + ').');
      s.push(MONTH_TIP[m.symbol][m.group]);
      blocks.push(textBlock('month-' + Y + '-' + pad2(i + 1), s, D.BRANCHES_KO[m.pillar.branchIndex] + '월 · ' + md(m.term) + '~'));
    });
    ['first', 'second'].forEach(function (k, i) {
      var h = f.halves[i], o = f.halves[1 - i];
      var s = [(i ? '뒤의 여섯 달(하반기)엔' : '앞의 여섯 달(상반기)엔') + ' 오르는 달 ' + h.counts.up + '번, 쉬는 달 ' + h.counts.down + '번이에요.'];
      s.push(h.score > o.score ? '앞뒤 여섯 달 중 힘이 더 붙는 쪽이에요.' : h.score < o.score ? '앞뒤 여섯 달 중 다지며 쉬어 가는 쪽이에요.' : '앞뒤 여섯 달의 흐름이 비슷해요.');
      s.push(h.score > o.score ? '하고 싶던 일을 이때 시작해 봐요.' : '서두르지 말고 준비를 탄탄히 해요.');
      blocks.push(textBlock('half-' + k, s, i ? '뒤의 여섯 달 흐름(하반기)' : '앞의 여섯 달 흐름(상반기)'));
    });
    var a = f.halves[0].score, b = f.halves[1].score;
    var lead = a > b ? '앞의 여섯 달에 힘을 내고 뒤의 여섯 달엔 다져요' : a < b ? '앞의 여섯 달엔 다지고 뒤의 여섯 달에 힘을 내요' : '한 해 내내 고르게 흘러가요';
    return { id: 'months', no: 7, title: Y + '년 월운 분석', lead: lead + '.', blocks: blocks, highlight: hl };
  }

  /* ---------- 9. 종합 조언·한 페이지 요약 ---------- */
  function adviceSection(ctx) {
    var f = ctx.flow, n = ctx.natal, u = n.useful, ds = ctx.cand.chart.day.stemIndex, g = Math.floor(f.annual.stemGod.index / 2);
    var bm = f.best ? D.BRANCHES_KO[f.best.pillar.branchIndex] + '월(' + f.best.term.nameKo + '부터)' : null;
    var cm = f.caution ? D.BRANCHES_KO[f.caution.pillar.branchIndex] + '월(' + f.caution.term.nameKo + '부터)' : null;
    var actions = [I.EASY_EL[u.primary].tipLow[0], MONTH_TIP[f.annual.symbol][g], cm ? '주의 달엔 일정을 넉넉히 잡아요.' : '좋은 습관 하나를 1년 동안 이어 가요.'];
    var s = [];
    s.push(bm ? '가장 힘이 붙는 달은 ' + ieyo(bm) + '.' : '올해는 특별히 튀는 좋은 달은 없어요.');
    s.push(cm ? '쉬어 가며 조심할 달은 ' + ieyo(cm) + '.' : '올해는 특별히 조심할 달은 없어요.');
    s.push('도움 기운인 ' + ELS[u.primary] + ' 기운을 생활에서 챙겨요.');
    actions.forEach(function (x) { s.push(x); });
    var blocks = [textBlock('advice', s, '올해를 위한 조언')];
    var st = I.EASY_STEM[ds];
    var def = st.image + ', ' + LEVEL_WORD[n.strength.level] + ' 사주예요.';
    var kw = ['#' + GROUP_KEY[g], '#' + ELS[u.primary] + ' 기운', '#' + SYMBOL_WORD[f.annual.symbol].slice(2).replace(/\(.*\)/, "")];
    blocks.push({ type: 'summary', definition: def, keywords: kw, best: bm || '뚜렷한 달 없음', caution: cm || '뚜렷한 달 없음', actions: actions, disclaimer: DISCLAIMER.join(' ') });
    return { id: 'advice', no: 9, title: '종합 조언과 한 페이지 요약', lead: def, blocks: blocks, summary: blocks[1] };
  }

  /* ---------- 조립 ---------- */
  // ctx: { res, cand, year, clockOf(ms)→표시 시계 필드 }
  function buildReport(res, cand, fortune, clockOf) {
    var natal = AN.analyzeNatal(cand);
    var flow = AN.analyzeFortune(cand, natal, fortune, res.solarDate);
    var ctx = { res: res, cand: cand, natal: natal, flow: flow, year: fortune.year, clockOf: clockOf };
    var sections = [chartSection(ctx), elementSection(ctx), strengthSection(ctx), usefulSection(ctx), lifeSection(ctx),
      yearSection(ctx), monthSection(ctx), adviceSection(ctx)];
    var st = res.settings, kr = res.place.zone === D.KR_ZONE;
    var basis = {
      time: !cand.chart.hour ? 'untimed' : st.longitudeCorrection ? 'longitude' : kr && st.kstStandard ? 'kst-utc9' : 'local-legal',
      zi: st.ziMode === 'sameDay' ? '야자시(자정에 일주 변경)' : '정자시(23시에 일주 변경)',
      term: '입춘·절입 시각 기준', strength: AN.STANDARDS.strength, useful: AN.STANDARDS.useful, hehua: AN.STANDARDS.hehua
    };
    return { year: fortune.year, natal: natal, flow: flow, basis: basis, sections: sections, summary: sections[sections.length - 1].summary, disclaimer: DISCLAIMER };
  }
  /* AI가 대신 쓸 수 있는 칸 목록(순서대로) */
  function readingBlocks(report) {
    var out = [];
    report.sections.forEach(function (sec) {
      sec.blocks.forEach(function (b) { if (b.readingId) out.push({ section: sec, block: b }); });
    });
    return out;
  }

  App.report = Object.freeze({
    buildReport: buildReport, readingBlocks: readingBlocks, DISCLAIMER: DISCLAIMER,
    SYMBOL: SYMBOL, SYMBOL_WORD: SYMBOL_WORD, FIT: FIT, EL: EL
  });
})(globalThis);
