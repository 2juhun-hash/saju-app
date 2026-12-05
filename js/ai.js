/* ai.js — AI 풀이(GPT·Claude·Gemini): 요청 페이로드·캐시 키·스트리밍 파싱·키/캐시 저장·결과 칸 실행.
   DOM 접근 없음, fetch/storage는 매개변수로 받는다.
   API 키는 코드·로그에 두지 않는다(브라우저 저장소에만 두고, 정해진 서비스 주소의 요청 헤더에만 사용). */
(function (root) {
  'use strict';
  var App = root.SajuApp;
  if (!App) return;
  var D = App.data, S = App.saju, I = App.interpret;

  var API = 'https://api.openai.com/v1';
  var API_CLAUDE = 'https://api.anthropic.com/v1';
  var API_GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
  var MAX_TOKENS = 1500;
  var CLAUDE_MAX_TOKENS = 16000;
  var CLAUDE_DEFAULT_MODEL = 'claude-opus-5-5';
  var CACHE_MAX = 20;
  var IDLE_MS = 60000;   // 첫 조각·조각 사이 무응답 제한
  var PROVIDERS = Object.freeze({
    gpt: Object.freeze({ id: 'gpt', label: 'GPT', company: 'OpenAI', keyHint: 'sk-...' }),
    claude: Object.freeze({ id: 'claude', label: 'Claude', company: 'Anthropic', keyHint: 'sk-ant-...' }),
    gemini: Object.freeze({ id: 'gemini', label: 'Gemini', company: 'Google', keyHint: 'AIza...' })
  });
  var PROVIDER_IDS = ['gpt', 'claude', 'gemini'];
  function providerOf(p) { return PROVIDERS[p] ? p : 'gpt'; }
  /* GPT는 기존 키·모델·목록 저장 이름을 그대로 쓴다(복사·재입력 없이 이어서 사용). 답 캐시는 세 서비스 모두 v2(예전 v1 답은 쓰지 않음). */
  function storageKeys(provider) {
    provider = providerOf(provider);
    if (provider === 'gpt') return { key: 'saju.ai.key', model: 'saju.ai.model', models: 'saju.ai.models', cache: 'saju.ai.gpt.cache.v2' };
    var b = 'saju.ai.' + provider + '.';
    return { key: b + 'key', model: b + 'model', models: b + 'models', cache: b + 'cache.v2' };
  }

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

  /* 13차: 어느 AI든 앱 기본 풀이와 같은 요즘 말·쉬운 낱말을 쓰게 하는 낱말 목록 */
  var GOD_NAMES = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  var EASY_WORDS = [
    '낱말 고르기: 옛날 말이나 한자 말 대신 요즘 초등학생이 쓰는 말을 골라요. 아래 짝을 그대로 써요.',
    '일간 → 나를 나타내는 글자, 십신 → 글자의 역할, 원국 → 태어날 때 받은 여덟 글자',
    '천간 → 윗글자, 지지 → 아랫글자, 지장간 → 숨은 글자, 오행 → 다섯 기운',
    '용신 → 가장 필요한 기운, 희신 → 돕는 기운, 기신 → 줄이면 좋은 기운, 구신 → 줄일 기운을 돕는 기운, 조후 → 계절 맞추기',
    '격국 → 사주의 뼈대, 대운 → 10년 흐름, 세운 → 올해 흐름, 월운 → 이 달 흐름',
    '신강 → 힘이 넉넉한 편, 신약 → 힘이 여린 편, 중화 → 힘이 알맞은 편',
    '합 → 손잡음, 충 → 부딪힘, 형 → 서로 긁힘, 파 → 틈이 생김, 해 → 서운함, 신살 → 별',
    '비겁 → 나와 닮은 기운, 식상 → 내가 펼치는 기운, 재성 → 내가 다루는 기운, 관성 → 나를 다잡는 기운, 인성 → 나를 돕는 기운',
    GOD_NAMES.map(function (n, i) { return n + ' → ' + I.EASY_GOD[i].short; }).join(', '),
    '관록·재물·배우자복·귀인·액운·살 같은 옛말은 일·돈 관리·가까운 사람·도와주는 사람·조심할 때 같은 요즘 말로 바꿔요.',
    '한자 용어를 쓸 때는 반드시 쉬운 말을 먼저 쓰고, 한자 용어는 그 바로 뒤 괄호에 넣어요. 예: 박사님(편인), 봄이 시작되는 날(입춘). 괄호 없이 한자 용어만 쓰지 마요.'
  ];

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
    // 대운 나이·시작 나이를 포함해 출생 연도를 좁힐 값은 모든 경로에서 지운다(순서는 배열 순서로 남음)
    stripBirthHints(payload);
    return payload;
  }

  function buildMessages(payload) {
    var prompt = SYSTEM_PROMPT + '\n' + EASY_WORDS.join('\n');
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

  var READING_TOPICS = {
    birthHour: '태어난 시로 보는 속마음',
    dayStrength: '나를 받쳐 주는 힘',
    birthSeason: '태어난 달의 계절',
    dayStemGood: '성격과 좋은 점',
    dayStemStudy: '공부하고 일하는 방식',
    dayStemPeople: '친구와 가족을 대하는 방식',
    dayStemCare: '마음이 힘들 때 해 볼 일',
    dayStemFit: '잘 맞을 수 있는 활동',
    dayStemCheer: '응원 한마디',
    elementHigh: '가장 많이 보이는 기운',
    elementZero: '겉글자에 없는 기운',
    tenGod: '자주 보이는 역할',
    daewoonIntro: '오래 이어지는 흐름 소개'
  };
  var READING_LIMITS = { gpt: 32000, claude: 32000 };   // Gemini는 한도를 보내지 않음(모델마다 달라 넘치면 거절됨, 비우면 모델 최대)
  var READING_TIMEOUT_MS = 300000;

  function readingId(kind, index) {
    if (kind === 'daewoonItem') return 'daewoonItem-' + String(index + 1).padStart(2, '0');
    return Object.prototype.hasOwnProperty.call(READING_TOPICS, kind) ? kind : '';
  }
  function monthReadingId(year, index) {
    return 'month-' + year + '-' + String(index + 1).padStart(2, '0');
  }

  /* ---------- 11차: 지침 보고서 칸 ---------- */
  var REPORT_TOPICS = {
    chart: '사주 원국과 계산 근거(채택한 기준 포함)', elements: '오행 분포와 많고 적은 기운',
    strength: '득령·득지·득세로 본 일간 강약', relations: '신살과 합충형파해',
    pattern: '격국(사주의 뼈대)과 성패', useful: '용신·희신·기신·구신과 조후',
    character: '성격·기질', work: '공부·일·적성', money: '재물운(돈 관리 습관)', relationship: '애정·대인관계',
    routine: '생활 리듬으로 본 건강 경향(진단 금지)', decades: '지금 대운과 다음 대운',
    'year-areas': '올해 영역별(공부·일, 돈, 사람, 생활) 흐름',
    'half-first': '상반기(인월~미월) 흐름', 'half-second': '하반기(신월~축월) 흐름', advice: '종합 조언과 행동 전략'
  };
  var SLOT_KO = { year: '연주', month: '월주', day: '일주', hour: '시주', decade: '대운', 'year-luck': '세운', 'month-luck': '월운' };
  /* 보고서에서 AI에 보낼 판정값만 고른다(날짜·시각·나이로 출생을 되살릴 값 없음) */
  function reportFacts(rep) {
    var n = rep.natal, f = rep.flow, AN = App.analysis;
    function el(i) { return i === null || i === undefined ? null : D.ELEMENTS[i]; }
    function slots(r) { return r.members.map(function (m) { return m.scope === 'natal' ? SLOT_KO[m.slot] : SLOT_KO[m.scope === 'year' ? 'year-luck' : m.scope === 'month' ? 'month-luck' : 'decade']; }); }
    function rel(r) { return { kind: r.name, between: slots(r), result: el(r.element), state: r.state || null }; }
    var u = n.useful, st = n.strength;
    return {
      standards: Object.assign({}, AN.STANDARDS, { time: undefined, zi: undefined }),
      basis: rep.basis,
      elements: n.elements.rows.map(function (r) { return { element: el(r.element), surface: r.count, hidden: r.hidden, status: r.status }; }),
      elementBasis: '천간+지지 본기 ' + n.elements.total + '자',
      strength: { monthPower: st.parts.ryeong, monthState: st.parts.ryeongState, roots: st.parts.ji, support: st.parts.se,
        total: st.score === null ? [st.scoreMin, st.scoreMax] : st.score, level: AN.STANDARDS && { strong: '신강', weak: '신약', balanced: '중화' }[st.level],
        uncertain: st.uncertain, saryeong: D.STEMS[st.saryeong.stemIndex] },
      stars: n.stars.map(function (x) { return { name: x.name, at: SLOT_KO[x.slot], basis: x.bases.map(function (b) { return b === 'dayStem' ? '일간' : SLOT_KO[b]; }) }; }),
      relations: n.relations.map(rel),
      pattern: { name: n.pattern.name, keyStem: D.STEMS[n.pattern.stemIndex], shown: n.pattern.transparent, broken: n.pattern.broken,
        special: n.pattern.special ? n.pattern.special.name : null, specialNote: n.pattern.specialNote },
      useful: { yongsin: el(u.primary), alternate: el(u.alternate), huisin: el(u.joy), gisin: el(u.avoid), gusin: el(u.assistAvoid),
        climate: u.climate ? { element: el(u.climate.element), season: u.climate.season, applied: u.climate.applied } : null, reasons: u.reasons },
      decade: f.decade ? { ganji: S.pillarText(f.decade.item.pillar), trend: f.decade.symbol,
        next: f.nextDecade ? { ganji: S.pillarText(f.nextDecade.item.pillar), trend: f.nextDecade.symbol } : null } : null,
      year: { id: 'year-' + f.annual.year, ganji: S.pillarText(f.annual.pillar), stemGod: f.annual.stemGod.name, branchGod: f.annual.branchGod.name,
        stemFit: f.annual.stemFit, branchFit: f.annual.branchFit, trend: f.annual.symbol,
        byPillar: f.annual.perPillar.map(function (p) { return { pillar: SLOT_KO[p.slot], relations: p.relations.map(function (r) { return r.name; }) }; }),
        withDecade: f.annual.decadeRelations.map(rel) },
      months: f.months.map(function (m, i) {
        return { id: monthReadingId(f.annual.year, i), term: m.term.nameKo, ganji: S.pillarText(m.pillar), stemGod: m.stemGod.name, branchGod: m.branchGod.name,
          area: m.area, stemFit: m.stemFit, branchFit: m.branchFit, trend: m.symbol,
          weakened: m.weakened.map(function (w) { return SLOT_KO[w.slot] + ' ' + w.god.name; }), relations: m.relations.slice(0, 4).map(rel) };
      }),
      halves: f.halves.map(function (h) { return h.counts; }),
      bestMonth: f.best ? monthReadingId(f.annual.year, f.best.index) : null,
      cautionMonth: f.caution ? monthReadingId(f.annual.year, f.caution.index) : null
    };
  }
  var REPORT_RULES = [
    '너는 정통 명리 상담가예요. 앱이 검증한 계산값과 판정만 근거로 풀이해요.',
    '초등학생도 알아듣는 쉬운 해요체로 써요. 한 문장은 40자 안으로 짧게 써요.',
    '문장마다 줄을 바꿔요. 전문 용어는 쉬운 말 뒤 괄호에 써요. 예: 나를 다잡는 기운(관성)',
    '한자는 용어가 처음 나올 때 한글 바로 뒤 괄호 안에만 써요.',
    '칸마다 첫 문장은 요약이고, 어떤 글자·십신·오행 관계를 보고 그렇게 봤는지 꼭 밝혀요.',
    '확실하지 않으면 "확실하지 않아요", 짐작이면 "짐작이에요"라고 먼저 말해요.',
    '미래나 성격을 단정하거나 겁주지 마요. 건강, 돈, 결혼, 이별, 사고, 승진을 예언하지 마요.',
    '건강은 생활 리듬만 말하고 진단·치료는 말하지 마요. 돈은 습관만 말하고 투자 판단은 하지 마요.',
    '받은 값을 바꾸거나 새로 계산하지 마요. 표·날짜·숫자는 앱이 보여 주니 다시 쓰지 마요.',
    '제목은 요청 순서대로 한 번씩 ## <ID> 형식으로 써요.',
    '달 칸은 3~4문장, 다른 칸은 4~8문장으로 써요. 칸마다 해 볼 만한 행동을 하나 담아요.',
    '풀이 전체에서 같은 문장을 반복하지 마요.',
    '제목과 문장만 써요. 마지막 줄은 ## END로 끝내요.'
  ];
  /* 출생 연도·나이를 되살릴 수 있는 값을 깊이 지운다 */
  var BIRTH_HINT_KEYS = ['fromAge', 'toAge', 'startAge', 'endAge', 'startKoreanAge', 'endKoreanAge', 'startYear', 'endYear',
    'firstYear', 'firstDecadeYear', 'changesThisYear', 'decadeChangesThisYear', 'firstDecadeStartsThisYear', 'firstDecadeAge', 'age', 'birthYear', 'solarDate', 'lunarDate'];
  function stripBirthHints(o) {
    if (Array.isArray(o)) o.forEach(stripBirthHints);
    else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) {
      if (BIRTH_HINT_KEYS.indexOf(k) >= 0) delete o[k]; else stripBirthHints(o[k]);
    });
    return o;
  }
  function buildReportReadingMessages(input, ids) {
    var payload = buildPayload(input);
    delete payload.fortunes;
    payload.daewoon.items = payload.daewoon.items.map(function (it) { return { ganji: it.ganji }; });
    delete payload.daewoon.startAge;
    payload.guideline = reportFacts(input.report);
    stripBirthHints(payload);
    var topics = ids.map(function (id) {
      return id + ' ' + (REPORT_TOPICS[id] || I.EXTRA_TITLES[id.slice(6)] ||
        (id.startsWith('month-') ? '그 달의 월운(원국·세운·대운과의 관계)' : id.startsWith('year-') ? '올해 세운: 원국 기둥별 작용과 영역별 풀이' : '해당 칸'));
    });
    return [
      { role: 'system', content: REPORT_RULES.concat(EASY_WORDS).join('\n') },
      { role: 'user', content: '아래 계산값을 보고 풀이를 써 주세요.\n받은 ID만 제목에 써 주세요.\n' +
        '요청할 ID와 뜻\n' + topics.join('\n') + '\n앱이 계산한 값\n' + JSON.stringify(payload) }
    ];
  }

  function buildReadingMessages(input, ids) {
    if (input.report) return buildReportReadingMessages(input, ids);
    // 기존 허용 필드만 골라 보내고, 연·월은 절입 날짜 대신 관계·오행 판정만 보낸다.
    var payload = buildPayload(input);
    var chart = input.chart, extremes = I.getElementExtremes(input.elements.counts);
    payload.dayStrength = I.getDayStrength(chart);
    payload.birthSeason = ['봄', '여름', '가을', '겨울'][I.getBirthSeason(chart.month.branchIndex)];
    payload.elementHigh = extremes.max.map(function (i) { return D.ELEMENTS[i]; });
    payload.elementZero = extremes.zero.map(function (i) { return D.ELEMENTS[i]; });
    payload.tenGodRanking = I.rankTenGods(input.relations.counts);
    function relations(f) {
      return {
        ganji: S.pillarText(f.pillar),
        stemGod: f.stemGod.name, branchGod: f.branchGod.name, dayBranchRelation: f.dayBranchRelation,
        elements: f.elements.map(function (e) {
          return { part: e.part, element: D.ELEMENTS[e.element], effect: e.effect };
        })
      };
    }
    payload.fortunes = {};
    input.fortunes.forEach(function (f) {
      payload.fortunes['year-' + f.year] = relations(f);
      f.months.forEach(function (m, i) { payload.fortunes[monthReadingId(f.year, i)] = relations(m); });
    });
    payload.daewoon.items = payload.daewoon.items.map(function (item, i) {
      var pillar = input.daewoon.items[i].pillar;
      return Object.assign({
        id: readingId('daewoonItem', i),
        stemElement: D.ELEMENTS[D.STEM_ELEMENT[pillar.stemIndex]],
        branchElement: D.ELEMENTS[D.BRANCH_ELEMENT[pillar.branchIndex]]
      }, item);
    });
    var topics = ids.map(function (id) {
      return id + ' ' + (READING_TOPICS[id] || I.EXTRA_TITLES[id.slice(6)] ||
        (id.startsWith('month-') ? '달의 흐름' : id.startsWith('year-') ? '한 해의 흐름' : '해당 칸의 오래 이어지는 흐름'));
    });
    return [
      { role: 'system', content: [
        '초등학생도 알아듣는 쉬운 해요체로 써요.',
        '문장은 마흔 자 안팎으로 짧게 쓰되, 설명에 필요하면 더 길게 써도 돼요.',
        '문장마다 줄을 바꿔요. 한자는 한글 바로 뒤 괄호 안에 써요.',
        '미래나 성격을 단정하거나 겁주지 마요.',
        '건강, 돈, 결혼, 이별, 사고, 승진을 예언하지 마요.',
        '받은 계산값만 써요. 값을 바꾸거나 빈 값을 짐작하지 마요.',
        '새로 계산하지 마요. 본문에는 숫자나 날짜를 다시 쓰지 마요.',
        '제목은 요청 순서대로 한 번씩 ## <ID> 형식으로 써요.',
        '일반 항목마다 6~10문장, 달마다 4~6문장, 10년 흐름 칸마다 5~7문장으로 자세히 써요.',
        '항목마다 받은 계산값에서 어떤 기운이나 글자를 보고 그렇게 풀이했는지 쉬운 말로 설명해요.',
        '항목마다 생활 속 예시를 하나 이상 들어요.',
        '항목마다 실제로 해 볼 수 있는 팁 두 가지를 담아요. “이렇게 해 보면 좋아요”처럼 권해요.',
        '풀이 전체에서 같은 문장을 반복하지 마요.',
        '제목과 문장만 써요. 마지막 줄은 ## END로 끝내요.'
      ].concat(EASY_WORDS).join('\n') },
      { role: 'user', content: '아래 계산값을 보고 풀이를 써 주세요.\n받은 ID만 제목에 써 주세요.\n' +
        '요청할 ID와 뜻\n' + topics.join('\n') + '\n앱이 계산한 값\n' + JSON.stringify(payload) }
    ];
  }

  function validReadingSentence(s) {
    if (!s || /<\/?[a-z][^>]*>/i.test(s)) return false;
    var plain = s.replace(/([가-힣])\(\p{Script=Han}+\)/gu, '$1');
    var outside = plain;
    while (/\([^()]*\)/.test(outside)) outside = outside.replace(/\([^()]*\)/g, '');
    if (/\p{Script=Han}/u.test(outside)) return false;
    var absolute = /반드시|무조건|틀림없이|운명이에요|정해져 있어요|피할 수 없어요/;
    var alarming = /저주|큰일 나|불행해|죽을|죽어/;
    var accidentOrIllness = /(?:사고|병)[이가에]? +(?:나요|나겠|날 거|생겨요|생길 거|걸려요|걸리겠|걸릴 거|걸리게 돼요)|사고를? +당(?:해요|하겠|할 거|하게 돼요)/;
    var lossOrBreakup = /돈(?:을)? +잃(?:어요|겠|을 거|게 돼요)|헤어(?:져요|지겠|질 거|지게 돼요)/;
    var otherPrediction = /(?:결혼|이별|승진)(?:을 +)?(?:해요|할 거|하(?:게 돼요|겠어요|게 될 거))|부자가 (?:돼요|될 거)/;
    return !absolute.test(plain) && !alarming.test(plain) && !accidentOrIllness.test(plain) &&
      !lossOrBreakup.test(plain) && !otherPrediction.test(plain);
  }

  function splitReadingSentences(line) {
    // 소수점은 본문에 남기고, 문장 끝에 붙은 닫는 따옴표와 줄 끝 이모지도 함께 보존한다.
    var marks = /(?:[!?]|(?<!\d)\.|\.(?!\d))[.!?]*[)"'’”」』]*(?:[ \p{Extended_Pictographic}\p{Emoji_Presentation}\p{Emoji_Modifier}\uFE0F\u200D]+$)?/gu;
    var sentences = [], start = 0;
    for (var mark of line.matchAll(marks)) {
      var end = mark.index + mark[0].length;
      sentences.push(line.slice(start, end).trim());
      start = end;
    }
    if (start < line.length) sentences.push(line.slice(start).trim());
    return sentences;
  }

  /* 다음 제목으로 닫힌 본문만 내보낸다. 같은 ID가 다시 나오면 먼저 받은 본문도 뺀다. */
  function createReadingParser(ids) {
    var wanted = new Set(ids), seen = new Set(), sections = Object.create(null);
    var current = '', sentences = [], tail = '', ended = false, dirty = false;
    function line(raw) {
      if (ended) return;
      var value = raw.trim();
      if (!/^\s*## /.test(raw)) {
        if (!current || !value) return;
        for (var sentence of splitReadingSentences(value)) {
          if (validReadingSentence(sentence)) sentences.push(sentence);
        }
        return;
      }
      if (current && sentences.length) {
        sections[current] = sentences.join('\n');
        dirty = true;
      }
      current = ''; sentences = [];
      var heading = /^## ([^\s#]+)$/.exec(value);
      if (!heading) return;
      var id = heading[1];
      if (id === 'END') { ended = true; return; }
      if (!wanted.has(id)) return;
      if (seen.has(id)) {
        if (Object.prototype.hasOwnProperty.call(sections, id)) { delete sections[id]; dirty = true; }
      } else {
        seen.add(id);
        current = id;
      }
    }
    return {
      feed: function (chunk) {
        var parts = (tail + chunk).split(/\r?\n/);
        tail = parts.pop();
        dirty = false;
        parts.forEach(line);
        return dirty;
      },
      end: function () { if (tail) { line(tail); tail = ''; } },
      sections: sections
    };
  }

  function readingCountText(ids, reading) {
    var written = ids.filter(function (id) { return !!reading.sections[id]; }).length;
    if (reading.busy) return '받은 칸 ' + written + ' / ' + ids.length;
    var basic = ids.length - written;
    return 'AI가 쓴 칸 ' + written + '개 · 기본 풀이로 채운 칸 ' + basic + '개';
  }

  /* 이 모드는 기존 AI 카드의 저장소와 결과 칸을 거치지 않는다. */
  function makeReading(fetchFn, onChange) {
    var guard = makeGuard(), ctl, timer;
    var reading = { busy: false, provider: '', model: '', sections: {}, code: '' };
    function stop() {
      guard.next();
      if (timer !== undefined) root.clearTimeout(timer);
      timer = undefined;
      if (ctl) ctl.abort();
      ctl = null;
    }
    function reset(code) {
      stop();
      Object.assign(reading, { busy: false, sections: {}, provider: '', model: '', code: code || '' });
      onChange(reading);
    }
    function start(opt) {
      if (!opt.key || !opt.model) { reset('SETTINGS'); return Promise.resolve(); }
      stop();
      var token = guard.next(), parser = createReadingParser(opt.ids), received = false;
      ctl = typeof root.AbortController === 'function' ? new root.AbortController() : null;
      Object.assign(reading, { busy: true, sections: parser.sections, provider: opt.provider, model: '', code: '' });
      onChange(reading);
      function finish(code) {
        if (!guard.isCurrent(token)) return;
        stop();
        var partial = ['TIMEOUT', 'TRUNCATED', 'INCOMPLETE', 'BROKEN'].includes(code) ||
          (code === 'NETWORK' && received);
        if (!code || partial) parser.end();
        else reading.sections = {};
        var missing = code === 'EMPTY' || (!code && Object.keys(reading.sections).length < opt.ids.length);
        reading.busy = false;
        reading.code = partial ? 'PARTIAL' : missing ? 'MISSING' : code;
        onChange(reading);
      }
      timer = root.setTimeout(function () { finish('TIMEOUT'); }, READING_TIMEOUT_MS);
      var request;
      try {
        request = streamChat(fetchFn, {
          provider: opt.provider, key: opt.key, model: opt.model, messages: opt.messages,
          signal: ctl && ctl.signal, maxTokens: READING_LIMITS[opt.provider], sectionReading: true,
          onModel: function (model) { if (guard.isCurrent(token)) reading.model = model; },
          onDelta: function (delta) {
            if (!guard.isCurrent(token)) return;
            received = true;
            if (parser.feed(delta)) onChange(reading);
          }
        });
      } catch (e) {
        request = Promise.reject(e);
      }
      return request.then(function () { finish(''); }, function (e) { finish(e && e.code || 'HTTP'); });
    }
    return { start: start, reset: reset, state: reading };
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
  function cacheKey(payload, model, provider) {
    return 'v2:' + providerOf(provider) + ':' + hash(JSON.stringify([model, payload]));
  }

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
  function pickGptModel(ids) {
    var minis = ids.filter(function (id) { return id.indexOf('mini') >= 0; }).sort(newer);
    return minis[0] || ids.slice().sort(newer)[0] || '';
  }
  /* Gemini: 이름에 flash가 있는 모델 중 버전 숫자가 가장 높은 것. 같은 버전이면 이름의 날짜를 비교하고, 판별할 수 없으면 ''(직접 고르기). */
  function geminiVersion(id) { var m = /^gemini-(\d+(?:\.\d+)?)-/.exec(id); return m ? parseFloat(m[1]) : null; }
  function geminiDate(id) {
    var m = /-(\d{4})-(\d{2})-(\d{2})$/.exec(id);
    if (m) return m[1] + m[2] + m[3];
    if ((m = /-(\d{2})-(\d{4})$/.exec(id))) return m[2] + m[1] + '00';      // -MM-YYYY
    if ((m = /-(\d{2})-(\d{2})$/.exec(id))) return '0000' + m[1] + m[2];    // -MM-DD (연도 없음)
    return null;
  }
  function pickGeminiModel(ids) {
    var flash = ids.filter(function (id) { return /flash/.test(id) && geminiVersion(id) !== null; });
    if (!flash.length) return '';
    var top = Math.max.apply(null, flash.map(geminiVersion));
    var best = flash.filter(function (id) { return geminiVersion(id) === top; });
    if (best.length === 1) return best[0];
    var dated = best.map(function (id) { return { id: id, d: geminiDate(id) }; });
    if (dated.some(function (x) { return x.d === null; })) return '';
    dated.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    return dated[0].d === dated[1].d ? '' : dated[0].id;
  }
  function pickDefaultModel(ids, provider) {
    provider = providerOf(provider);
    ids = ids || [];
    if (provider === 'claude') return ids.indexOf(CLAUDE_DEFAULT_MODEL) >= 0 || !ids.length ? CLAUDE_DEFAULT_MODEL : ids[0];
    if (provider === 'gemini') return pickGeminiModel(ids);
    return pickGptModel(ids);
  }
  function filterClaudeModels(list) {
    return (list || []).map(function (m) { return m && m.id; }).filter(function (id) { return typeof id === 'string' && id; });
  }
  function filterGeminiModels(list) {
    return (list || []).filter(function (m) {
      return m && typeof m.name === 'string' && Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.indexOf('generateContent') >= 0;
    }).map(function (m) { return m.name.replace(/^models\//, ''); })
      .filter(function (id) { return /^gemini-/.test(id) && !/(image|tts|audio|live|embedding)/.test(id); });
  }

  /* ---------- 저장소 (모두 try/catch) ---------- */
  /* ls: localStorage(기기에 남음), ss: sessionStorage(이번 탭만). 키는 persist=false면 ss에만 둔다. 서비스마다 따로 저장한다. */
  function makeStore(ls, ss, provider) {
    var K = storageKeys(provider);
    ss = ss || { getItem: function () { return null; }, setItem: function () { throw new Error('x'); }, removeItem: function () {} };
    function sget(k) { try { return ss.getItem(k); } catch (e) { return null; } }
    function sset(k, v) { try { ss.setItem(k, v); return true; } catch (e) { return false; } }
    function sdel(k) { try { ss.removeItem(k); return true; } catch (e) { return false; } }
    function get(k) { try { return ls.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { ls.setItem(k, v); return true; } catch (e) { return false; } }
    function del(k) { try { ls.removeItem(k); return true; } catch (e) { return false; } }
    function readCache() { try { var o = JSON.parse(get(K.cache) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
    return {
      provider: providerOf(provider),
      getKey: function () { return sget(K.key) || get(K.key) || ''; },
      isSessionKey: function () { return !!sget(K.key); },
      /* 저장은 성공해도 반대편 삭제가 실패하면 false(화면에 알림) */
      setKey: function (k, persist) {
        if (persist === false) { if (!sset(K.key, k)) return false; return del(K.key); }
        if (!set(K.key, k)) return false; return sdel(K.key);
      },
      clearKey: function () { var a = del(K.key), b = sdel(K.key), c = del(K.models); return a && b && c; },
      getModel: function () { return get(K.model) || ''; },
      setModel: function (m) { return set(K.model, m); },
      getModels: function () { try { var a = JSON.parse(get(K.models) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
      setModels: function (a) { return set(K.models, JSON.stringify(a)); },
      /* 값은 { t: 본문, m: 실제로 답한 모델 }. getCache는 본문만, getCacheEntry는 둘 다 돌려준다. */
      getCache: function (k) { var e = this.getCacheEntry(k); return e ? e.text : null; },
      getCacheEntry: function (k) {
        var v = readCache()[k];
        if (typeof v === 'string') return { text: v, model: '' };
        return v && typeof v.t === 'string' ? { text: v.t, model: typeof v.m === 'string' ? v.m : '' } : null;
      },
      setCache: function (k, text, model) {
        var o = readCache(); delete o[k]; o[k] = model ? { t: text, m: model } : text;
        Object.keys(o).slice(0, Math.max(0, Object.keys(o).length - CACHE_MAX)).forEach(function (old) { delete o[old]; });
        return set(K.cache, JSON.stringify(o));
      }
    };
  }
  /* 새 모델 목록 반영: 목록에 없는 저장 모델은 지우고(목록이 0개여도) 기본값을 고른다. 고를 수 없으면 ''(요청 안 보냄).
     반환: { model, saved } */
  function applyModelList(store, ids, provider) {
    ids = ids || [];
    var saved = store.setModels(ids);
    var cur = store.getModel();
    var use = ids.indexOf(cur) >= 0 ? cur : (ids.length ? pickDefaultModel(ids, provider) : '');
    if (use !== cur && !store.setModel(use)) saved = false;
    return { model: use, saved: saved };
  }
  function lastFour(key) { return key ? key.slice(-4) : ''; }

  /* ---------- 오류 분류 ---------- */
  var ERR_TEXT = {
    NO_KEY: '이 AI를 쓰려면 설정에서 키를 넣어 주세요.',
    NO_MODEL: '쓸 모델을 골라 주세요. 설정에서 키를 저장하면 목록이 나와요.',
    UNAUTHORIZED: 'API 키가 맞지 않아요. 키를 다시 확인해 주세요.',
    RATE_LIMIT: '요청이 너무 많거나 사용 한도를 넘었어요. 잠시 뒤에 다시 해 주세요. (오류 429)',
    NETWORK: '인터넷 연결이나 브라우저 설정 때문에 AI에 닿지 못했어요.',
    ABORTED: '받기를 멈췄어요.',
    HTTP: 'AI가 요청을 받아 주지 않았어요.',
    EMPTY: 'AI가 빈 답을 보냈어요. 다시 해 주세요.',
    INCOMPLETE: '답이 중간에 끊겼어요. 받은 부분은 저장하지 않았어요. 다시 해 주세요.',
    TRUNCATED: '답이 너무 길어서 중간에 잘렸어요. 저장하지 않았어요. 다시 해 주세요.',
    REFUSAL: '이 AI가 이번 풀이는 쓰지 않겠다고 했어요. 다른 AI로 해 보세요.',
    SERVICE: 'AI 쪽에 문제가 생겨 답을 다 받지 못했어요. 잠시 뒤에 다시 해 주세요.',
    BROKEN: '답의 한 부분이 깨져서 왔어요. 받은 부분은 저장하지 않았어요. 다시 해 주세요.',
    TIMEOUT: 'AI가 너무 오래 답하지 않아서 멈췄어요. 잠시 뒤에 다시 해 주세요.'
  };
  function makeError(code, status) {
    var e = new Error(ERR_TEXT[code] || ERR_TEXT.HTTP);
    e.code = code; e.status = status || null;
    return e;
  }

  /* ---------- 스트리밍(SSE) 파서 ---------- */
  function createSseParser(onDelta, sectionReading) {
    var buf = '';
    var st = { finish: null, done: false, error: false, broken: false, refusal: false, model: '' };
    function line(l) {
      if (l.indexOf('data:') !== 0) return;
      var d = l.slice(5).trim();
      if (!d) return;
      if (d === '[DONE]') { st.done = true; return; }
      var j; try { j = JSON.parse(d); } catch (e) { st.broken = true; return; }   // 깨진 조각 = 그 칸 오류(캐시 금지)
      if (j && j.error) { st.error = true; return; }
      if (j && typeof j.model === 'string' && j.model) st.model = j.model;
      var ch = j && j.choices && j.choices[0];
      if (ch && typeof ch.finish_reason === 'string' && ch.finish_reason) st.finish = ch.finish_reason;
      if (ch && ch.delta && typeof ch.delta.refusal === 'string' && ch.delta.refusal) st.refusal = true;
      if (sectionReading && (st.refusal || st.finish === 'content_filter')) throw makeError('REFUSAL');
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

  /* Claude·Gemini 공용: 'event:'·'data:' 줄을 모아 빈 줄에서 이벤트 하나로 넘긴다. 청크 경계에서 갈라져도 이어 붙인다. */
  function createSseEventParser(onEvent) {
    var buf = '', ev = '', data = [], st = { broken: false };
    function dispatch() {
      if (!data.length) { ev = ''; return; }
      var raw = data.join('\n'), name = ev; ev = ''; data = [];
      var j; try { j = JSON.parse(raw); } catch (e) { st.broken = true; return; }   // 깨진 조각 = 그 칸 오류(캐시 금지)
      onEvent(name || (j && j.type) || '', j);
    }
    function line(l) {
      if (l === '') { dispatch(); return; }
      if (l.charAt(0) === ':') return;
      var i = l.indexOf(':'), field = i < 0 ? l : l.slice(0, i), v = i < 0 ? '' : l.slice(i + 1);
      if (v.charAt(0) === ' ') v = v.slice(1);
      if (field === 'event') ev = v;
      else if (field === 'data') data.push(v);
    }
    return {
      state: st,
      feed: function (chunk) {
        buf += chunk;
        var parts = buf.split(/\r?\n/);
        buf = parts.pop();
        parts.forEach(line);
      },
      end: function () { if (buf) { line(buf); buf = ''; } dispatch(); }
    };
  }

  function statusError(provider, status) {
    if (status === 401 || (provider !== 'gpt' && status === 403)) return makeError('UNAUTHORIZED', status);
    if (status === 429) return makeError('RATE_LIMIT', status);
    return makeError('HTTP', status);
  }
  function netError(e) { if (e && e.code) return e; return (e && e.name === 'AbortError') ? makeError('ABORTED') : makeError('NETWORK'); }
  function claudeHeaders(key) {
    return {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    };
  }

  /* 모델 목록. 반환: Promise<모델 ID 배열>. 키는 헤더로만 보낸다(URL·본문 금지), 리디렉션은 막는다. */
  function listModels(fetchFn, key, opt) {
    opt = opt || {};
    var provider = providerOf(opt.provider);
    function get(url, headers) {
      return fetchFn(url, { headers: headers, redirect: 'error', signal: opt.signal }).then(function (res) {
        if (!res.ok) throw statusError(provider, res.status);
        return res.json();
      }, function (e) { throw netError(e); });
    }
    if (provider === 'claude') {
      var ids = [];
      var cpage = function (after, n) {
        var url = API_CLAUDE + '/models' + (after ? '?after_id=' + encodeURIComponent(after) : '');
        return get(url, claudeHeaders(key)).then(function (j) {
          ids = ids.concat(filterClaudeModels(j && j.data));
          return j && j.has_more && j.last_id && n < 20 ? cpage(j.last_id, n + 1) : ids;
        });
      };
      return cpage('', 1);
    }
    if (provider === 'gemini') {
      var all = [];
      var page = function (token, n) {
        var url = API_GEMINI + '/models' + (token ? '?pageToken=' + encodeURIComponent(token) : '');
        return get(url, { 'x-goog-api-key': key }).then(function (j) {
          all = all.concat(filterGeminiModels(j && j.models));
          var next = j && j.nextPageToken;
          return next && n < 20 ? page(next, n + 1) : all;
        });
      };
      return page('', 1);
    }
    return get(API + '/models', { Authorization: 'Bearer ' + key }).then(function (j) { return filterGptModels(j && j.data); });
  }

  /* 응답 본문을 끝까지 읽는다. parser: { feed, end }, finish(): 종료 판정(오류면 throw) */
  function readStream(res, parser, finish, timed) {
    var dec = new root.TextDecoder('utf-8');
    var reader = res.body.getReader();
    function pump() {
      return timed(reader.read(), function () { try { if (reader.cancel) reader.cancel(); } catch (e) { /* 무시 */ } }).then(function (r) {
        if (r.done) { parser.feed(dec.decode()); parser.end(); return finish(); }
        parser.feed(dec.decode(r.value, { stream: true }));
        return pump();
      }, function (e) { throw netError(e); });
    }
    return pump().then(null, function (e) { throw e && e.code ? e : makeError('NETWORK'); });
  }

  /* 스트리밍. opt: { provider?, key, model, messages, signal?, maxTokens?, onDelta? }. provider 생략 = GPT.
     GPT는 400이면 max_completion_tokens → max_tokens로 1회 재시도. 반환: Promise<전체 텍스트> */
  function streamChat(fetchFn, opt) {
    var provider = providerOf(opt.provider);
    var textAll = '';
    function add(t) { textAll += t; if (opt.onDelta) opt.onDelta(t, textAll); }
    function model(m) { if (typeof m === 'string' && m && opt.onModel) opt.onModel(m); }
    /* 무응답 제한: 첫 조각·조각 사이 idleMs(기본 60초) 동안 아무것도 안 오면 끊고 TIMEOUT */
    var idleMs = opt.idleMs > 0 ? opt.idleMs : IDLE_MS;
    var ctl = typeof root.AbortController === 'function' ? new root.AbortController() : null;
    if (ctl && opt.signal) {
      if (opt.signal.aborted) ctl.abort();
      else if (opt.signal.addEventListener) opt.signal.addEventListener('abort', function () { ctl.abort(); });
    }
    var timedOut = false;
    function timed(promise, onTimeout) {
      if (typeof root.setTimeout !== 'function') return promise;   // 타이머가 없는 환경(테스트 VM 등)
      return new Promise(function (ok, fail) {
        var signal = opt.sectionReading && opt.signal;
        function cleanup() {
          root.clearTimeout(t);
          if (signal) signal.removeEventListener('abort', abort);
        }
        function abort() { cleanup(); fail(makeError('ABORTED')); }
        var t = root.setTimeout(function () {
          cleanup();
          timedOut = true;
          if (onTimeout) onTimeout();
          if (ctl) { try { ctl.abort(); } catch (e) { /* 무시 */ } }
          fail(makeError('TIMEOUT'));
        }, idleMs);
        if (signal) {
          if (signal.aborted) abort();
          else signal.addEventListener('abort', abort, { once: true });
        }
        promise.then(function (v) { cleanup(); ok(v); }, function (e) { cleanup(); fail(e); });
      });
    }
    function netError(e) {
      if (timedOut) return makeError('TIMEOUT');
      if (e && e.code) return e;
      return (e && e.name === 'AbortError') ? makeError('ABORTED') : makeError('NETWORK');
    }
    function post(url, headers, body) {
      if (opt.sectionReading && opt.signal && opt.signal.aborted) return Promise.reject(makeError('ABORTED'));
      return timed(fetchFn(url, { method: 'POST', headers: headers, body: JSON.stringify(body), signal: ctl ? ctl.signal : opt.signal, redirect: 'error' }));
    }
    var sys = opt.messages && opt.messages[0] ? opt.messages[0].content : '';
    var user = opt.messages && opt.messages[1] ? opt.messages[1].content : '';
    var run;
    if (provider === 'claude') {
      run = post(API_CLAUDE + '/messages', Object.assign(claudeHeaders(opt.key), {
        'content-type': 'application/json',
        'anthropic-beta': 'server-side-fallback-2026-07-01'
      }), {
        model: opt.model, max_tokens: opt.maxTokens || CLAUDE_MAX_TOKENS, stream: true, system: sys,
        messages: [{ role: 'user', content: user }], fallbacks: 'default'
      }).then(function (res) {
        if (!res.ok) throw statusError(provider, res.status);
        var st = { stop: null, done: false, error: false };
        var parser = createSseEventParser(function (name, j) {
          var type = (j && j.type) || name;
          if (type === 'error') { st.error = true; return; }
          if (type === 'message_start' && j.message) model(j.message.model);
          if (j && typeof j.model === 'string') model(j.model);   // 대신 답한 모델을 알려 주는 이벤트
          if (type === 'content_block_delta' && j.delta && j.delta.type === 'text_delta' && typeof j.delta.text === 'string' && j.delta.text) add(j.delta.text);
          else if (type === 'message_delta' && j.delta && j.delta.stop_reason) {
            st.stop = j.delta.stop_reason;
            if (opt.sectionReading && st.stop === 'refusal') throw makeError('REFUSAL');
          }
          else if (type === 'message_stop') st.done = true;
        });
        return readStream(res, parser, function () {
          if (st.error) throw makeError('SERVICE');
          if (parser.state.broken) throw makeError('BROKEN');
          if (st.stop === 'refusal') throw makeError('REFUSAL');
          if (st.stop === 'max_tokens' || st.stop === 'model_context_window_exceeded') throw makeError('TRUNCATED');
          if (!st.done) throw makeError('INCOMPLETE');
          return textAll;
        }, timed);
      }, function (e) { throw netError(e); });
    } else if (provider === 'gemini') {
      var id = String(opt.model || '').replace(/^models\//, '');
      run = post(API_GEMINI + '/models/' + encodeURIComponent(id) + ':streamGenerateContent?alt=sse', {
        'Content-Type': 'application/json', 'x-goog-api-key': opt.key
      }, {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: user }] }]
      }).then(function (res) {
        if (!res.ok) throw statusError(provider, res.status);
        var st = { finish: null, error: false, blocked: false };
        var parser = createSseEventParser(function (name, j) {
          if (!j) return;
          if (j.error) { st.error = true; return; }
          if (j.promptFeedback && j.promptFeedback.blockReason) st.blocked = true;
          model(j.modelVersion);
          var c = j.candidates && j.candidates[0];
          if (!c) return;
          var parts = c.content && c.content.parts;
          if (Array.isArray(parts)) parts.forEach(function (p) { if (p && !p.thought && typeof p.text === 'string' && p.text) add(p.text); });
          if (typeof c.finishReason === 'string' && c.finishReason) st.finish = c.finishReason;
        });
        return readStream(res, parser, function () {
          if (st.error) throw makeError('SERVICE');
          if (parser.state.broken) throw makeError('BROKEN');
          if (st.blocked) throw makeError('REFUSAL');
          if (st.finish === 'MAX_TOKENS') throw makeError('TRUNCATED');
          if (st.finish === 'STOP') return textAll;
          if (st.finish && st.finish !== 'FINISH_REASON_UNSPECIFIED') throw makeError('REFUSAL');
          throw makeError('INCOMPLETE');   // 종료 표시 없이 끊김
        }, timed);
      }, function (e) { throw netError(e); });
    } else {
      var attempt = function (tokenParam) {
        var body = { model: opt.model, messages: opt.messages, stream: true };
        body[tokenParam] = opt.maxTokens || MAX_TOKENS;
        return post(API + '/chat/completions', { 'Content-Type': 'application/json', Authorization: 'Bearer ' + opt.key }, body).then(function (res) {
          if (res.status === 400 && tokenParam === 'max_completion_tokens') return attempt('max_tokens');
          if (!res.ok) throw statusError(provider, res.status);
          var parser = createSseParser(add, opt.sectionReading);
          return readStream(res, parser, function () {
            var st = parser.state;
            model(st.model);
            if (st.error) throw makeError(opt.sectionReading ? 'SERVICE' : 'INCOMPLETE');
            if (st.broken) throw makeError('BROKEN');
            if (st.refusal) throw makeError('REFUSAL');
            if (st.finish === 'length') throw makeError('TRUNCATED');
            if (st.finish !== 'stop' || !st.done) throw makeError('INCOMPLETE');   // 끝 표시 없이 끊긴 답은 쓰지 않는다
            return textAll;
          }, timed);
        }, function (e) { throw netError(e); });
      };
      run = attempt('max_completion_tokens');
    }
    return run.then(function (t) {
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

  /* ---------- 결과 칸: 칸마다 중단 신호와 요청 번호를 따로 둔다. 한 칸의 오류·멈춤은 다른 칸에 영향 없음 ----------
     deps: { fetchFn, storeFor(provider), modelFor(provider), makeController?(), onChange(pane) }
     pane.status: idle | busy | done | error | stopped. 완료가 확인된 답(status 'done')만 캐시·PDF 대상. */
  function makePane(id, deps) {
    var guard = makeGuard(), ctl = null;
    var pane = { id: id, provider: 'gpt', status: 'idle', text: '', cached: false, error: null, model: '' };
    function changed() { if (deps.onChange) deps.onChange(pane); }
    function abortCurrent() { if (ctl) { try { ctl.abort(); } catch (e) { /* 무시 */ } } ctl = null; }
    function clear() { pane.status = 'idle'; pane.text = ''; pane.cached = false; pane.error = null; pane.model = ''; }
    function showHit(e, model) { pane.status = 'done'; pane.text = e.text; pane.cached = true; pane.model = e.model || model; }
    function fail(code) { clear(); pane.status = 'error'; pane.error = makeError(code); }
    /* 이전 요청을 무효화하고, snapshot이 있으면 저장해 둔 답만 찾아 보여 준다. */
    pane.reset = function (snapshot) {
      guard.next(); abortCurrent(); clear();
      if (snapshot) {
        var model = deps.modelFor(pane.provider), store = deps.storeFor(pane.provider);
        var hit = model ? store.getCacheEntry(cacheKey(snapshot.payload, model, pane.provider)) : null;
        if (hit) showHit(hit, model);
      }
      changed();
    };
    pane.setProvider = function (p, snapshot) { pane.provider = providerOf(p); pane.reset(snapshot); };
    pane.stop = function () {
      if (pane.status !== 'busy') return;
      guard.next(); abortCurrent();
      pane.status = 'stopped'; pane.error = makeError('ABORTED');
      changed();
    };
    /* snapshot: { payload, messages, maxTokens? } — 두 칸이 같은 계산값·같은 문장을 쓴다. force=true면 캐시를 건너뛴다. */
    pane.start = function (snapshot, force) {
      if (pane.status === 'busy') return null;
      var provider = pane.provider, store = deps.storeFor(provider);
      var key = store.getKey(), model = deps.modelFor(provider);
      guard.next(); abortCurrent();
      if (!key) { fail('NO_KEY'); changed(); return null; }
      if (!model) { fail('NO_MODEL'); changed(); return null; }
      var ck = cacheKey(snapshot.payload, model, provider);
      if (!force) {
        var hit = store.getCacheEntry(ck);
        if (hit) { clear(); showHit(hit, model); changed(); return null; }
      }
      clear(); pane.status = 'busy'; pane.model = model;
      ctl = deps.makeController ? deps.makeController() : null;
      var mine = ctl, token = guard.next();
      changed();
      return streamChat(deps.fetchFn, {
        provider: provider, key: key, model: model, messages: snapshot.messages,
        signal: mine ? mine.signal : undefined, maxTokens: provider === 'claude' ? undefined : snapshot.maxTokens,
        idleMs: deps.idleMs,
        onModel: function (m) { if (guard.isCurrent(token)) pane.model = m; },   // 실제로 답한 모델(대신 답한 경우 포함)
        onDelta: function (t, all) { if (guard.isCurrent(token)) { pane.text = all; changed(); } }
      }).then(function (text) {
        if (!guard.isCurrent(token)) return;
        ctl = null; pane.status = 'done'; pane.text = text; pane.cached = false;
        store.setCache(ck, text, pane.model);
        changed();
      }, function (e) {
        if (!guard.isCurrent(token)) return;
        ctl = null;
        pane.error = e && e.code ? e : makeError('HTTP');
        pane.status = pane.error.code === 'ABORTED' ? 'stopped' : 'error';
        changed();
      });
    };
    pane.completedText = function () { return pane.status === 'done' ? pane.text : ''; };
    return pane;
  }
  /* 화면 순서대로 완료된 답만 고른다(멈춤·잘림·오류 제외). */
  function completedAnswers(panes) {
    return panes.filter(function (p) { return p && p.completedText(); })
      .map(function (p) { return { provider: p.provider, label: PROVIDERS[p.provider].label, model: p.model, text: p.completedText() }; });
  }

  App.ai = Object.freeze({
    makeGuard: makeGuard, makeSlot: makeSlot,
    API: API, API_CLAUDE: API_CLAUDE, API_GEMINI: API_GEMINI, MAX_TOKENS: MAX_TOKENS, CLAUDE_DEFAULT_MODEL: CLAUDE_DEFAULT_MODEL,
    PROVIDERS: PROVIDERS, PROVIDER_IDS: PROVIDER_IDS, storageKeys: storageKeys,
    SYSTEM_PROMPT: SYSTEM_PROMPT, EASY_WORDS: EASY_WORDS, ERR_TEXT: ERR_TEXT,
    buildPayload: buildPayload, buildMessages: buildMessages, cacheKey: cacheKey,
    filterGptModels: filterGptModels, filterClaudeModels: filterClaudeModels, filterGeminiModels: filterGeminiModels,
    pickDefaultModel: pickDefaultModel,
    makeStore: makeStore, lastFour: lastFour, applyModelList: applyModelList,
    createSseParser: createSseParser, createSseEventParser: createSseEventParser,
    listModels: listModels, streamChat: streamChat, parseBlocks: parseBlocks,
    readingId: readingId, monthReadingId: monthReadingId, buildReadingMessages: buildReadingMessages, reportFacts: reportFacts, stripBirthHints: stripBirthHints, REPORT_RULES: REPORT_RULES,
    createReadingParser: createReadingParser, readingCountText: readingCountText, makeReading: makeReading,
    makePane: makePane, completedAnswers: completedAnswers
  });
})(globalThis);
