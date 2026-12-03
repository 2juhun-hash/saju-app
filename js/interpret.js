/* interpret.js — 규칙 기반 해석 문장 (자체 작성, 참고용). 같은 입력이면 같은 순서로 같은 문장을 반환한다. */
(function (root) {
  'use strict';
  var App = root.SajuApp || (root.SajuApp = {});
  var D = App.data;

  var DISCLAIMER = '이 해석은 전통 명리의 일반적인 상징을 정리한 참고용 문장입니다. ' +
    '미래를 단정하거나 건강·법률·투자 판단을 대신하지 않으며, 중요한 결정은 전문가와 상의하세요.';

  /* 일간 10종: 설계 5.4 문구 + 보충 문장 */
  var DAY_STEM = [
    { phrase: '먼저 방향을 세우고 일을 시작하는 모습', more: '큰 나무에 비유되며, 곧게 뻗어 나가려는 성향과 함께 주변과 보폭을 맞추는 연습이 균형점으로 이야기됩니다.' },
    { phrase: '여건에 맞춰 방법을 조정하고 관계를 이어가는 모습', more: '풀과 덩굴에 비유되며, 유연함이 장점으로 읽히고 자신의 기준을 분명히 하는 일이 함께 거론됩니다.' },
    { phrase: '생각과 감정을 밖으로 드러내고 활기를 더하는 모습', more: '태양에 비유되며, 주변을 밝히는 힘과 함께 속도를 조절하는 여유가 균형점으로 이야기됩니다.' },
    { phrase: '관심 있는 일을 꾸준히 살피고 세부를 다듬는 모습', more: '등불에 비유되며, 가까운 곳을 오래 비추는 집중력과 함께 시야를 넓히는 일이 거론됩니다.' },
    { phrase: '기준을 세우고 긴 호흡으로 일을 지탱하는 모습', more: '큰 산에 비유되며, 안정감이 장점으로 읽히고 변화에 마음을 여는 일이 균형점으로 이야기됩니다.' },
    { phrase: '자원과 조건을 살펴 실용적으로 정리하는 모습', more: '논밭의 흙에 비유되며, 기르고 가꾸는 성향과 함께 자신을 돌보는 일이 거론됩니다.' },
    { phrase: '기준을 분명히 하고 필요한 결정을 내리는 모습', more: '단단한 쇠에 비유되며, 결단력이 장점으로 읽히고 부드러운 전달 방식이 균형점으로 이야기됩니다.' },
    { phrase: '차이를 세밀하게 살피고 결과를 다듬는 모습', more: '보석에 비유되며, 섬세한 감각과 함께 완벽에 대한 부담을 덜어내는 일이 거론됩니다.' },
    { phrase: '여러 가능성을 열어 두고 변화에 대응하는 모습', more: '큰 물에 비유되며, 넓은 포용력이 장점으로 읽히고 흐름의 방향을 정하는 일이 균형점으로 이야기됩니다.' },
    { phrase: '작은 신호를 관찰하고 흐름을 파악하는 모습', more: '이슬과 빗물에 비유되며, 세심한 관찰력과 함께 생각을 행동으로 옮기는 일이 거론됩니다.' }
  ];

  /* 오행 과다(3자 이상)·부족(0자) 5×2 */
  var ELEMENT_HIGH = [
    '목이 많으면 성장과 시작의 기운이 두드러진다고 보며, 일을 넓히는 만큼 마무리를 챙기는 균형이 이야기됩니다.',
    '화가 많으면 표현과 열정의 기운이 두드러진다고 보며, 에너지를 나누어 쓰는 완급 조절이 이야기됩니다.',
    '토가 많으면 안정과 중재의 기운이 두드러진다고 보며, 익숙한 틀에서 한 걸음 나와 보는 유연함이 이야기됩니다.',
    '금이 많으면 판단과 정리의 기운이 두드러진다고 보며, 기준을 지키면서도 여지를 남기는 태도가 이야기됩니다.',
    '수가 많으면 생각과 적응의 기운이 두드러진다고 보며, 고민을 구체적인 실행으로 이어가는 일이 이야기됩니다.'
  ];
  var ELEMENT_ZERO = [
    '목이 드러나지 않으면 새로 시작하는 계기를 의식적으로 만들어 보는 것이 보완점으로 거론됩니다.',
    '화가 드러나지 않으면 생각과 감정을 밖으로 표현하는 연습이 보완점으로 거론됩니다.',
    '토가 드러나지 않으면 생활의 기준과 루틴을 세워 두는 것이 보완점으로 거론됩니다.',
    '금이 드러나지 않으면 우선순위를 정하고 정리하는 습관이 보완점으로 거론됩니다.',
    '수가 드러나지 않으면 한발 물러서 돌아보고 쉬는 시간이 보완점으로 거론됩니다.'
  ];

  /* 십신 10종 요약 */
  var TEN_GOD_SUMMARY = [
    '비견은 자기 기준과 주체성을 상징하며, 스스로 정한 방식으로 일을 이끄는 모습과 연결됩니다.',
    '겁재는 협력과 경쟁을 상징하며, 동료와 함께 움직이고 서로 자극을 주고받는 모습과 연결됩니다.',
    '식신은 꾸준한 표현을 상징하며, 좋아하는 일을 차분히 이어가고 결과물로 보여 주는 모습과 연결됩니다.',
    '상관은 새로운 표현을 상징하며, 기존 방식을 바꾸어 보고 아이디어를 드러내는 모습과 연결됩니다.',
    '편재는 유동적인 자원을 상징하며, 기회를 넓게 살피고 활동 범위를 넓히는 모습과 연결됩니다.',
    '정재는 계획적인 자원 관리를 상징하며, 차근차근 쌓고 관리하는 모습과 연결됩니다.',
    '편관은 압박과 과제를 상징하며, 어려운 과제를 맡아 돌파하려는 모습과 연결됩니다.',
    '정관은 규범과 책임을 상징하며, 약속과 질서를 지키며 신뢰를 쌓는 모습과 연결됩니다.',
    '편인은 탐구와 독자적 관점을 상징하며, 남다른 시각으로 깊이 파고드는 모습과 연결됩니다.',
    '정인은 배움과 지원을 상징하며, 배우고 받아들이며 주변의 도움을 잘 활용하는 모습과 연결됩니다.'
  ];

  /* 받침 유무에 따라 '과/와' 선택 */
  function withGwa(word) {
    var c = word.charCodeAt(word.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return word + '와';
    return word + (((c - 0xAC00) % 28) ? '과' : '와');
  }

  function stemLabel(i) { return D.STEMS_KO[i] + '(' + D.STEMS[i] + ')'; }

  function interpret(chart, elements, relations) {
    var out = [];
    var ds = chart.day.stemIndex;
    out.push({
      kind: 'dayStem',
      text: '전통 명리에서는 ' + stemLabel(ds) + ' 일간을 ' + withGwa(DAY_STEM[ds].phrase) + ' 연결해 읽습니다.',
      detail: DAY_STEM[ds].more
    });

    var high = [], zero = [];
    elements.counts.forEach(function (c, i) {
      if (c >= 3) high.push(i);
      if (c === 0) zero.push(i);
    });
    if (high.length) {
      out.push({
        kind: 'elementHigh',
        text: '비중이 높은 오행: ' + high.map(function (i) { return D.ELEMENTS[i] + ' ' + elements.counts[i] + '자'; }).join(', ') +
          ' (전체 ' + elements.total + '자 중).',
        detail: high.map(function (i) { return ELEMENT_HIGH[i]; }).join(' ')
      });
    }
    if (zero.length) {
      out.push({
        kind: 'elementZero',
        text: '표면에 나타나지 않은 오행: ' + zero.map(function (i) { return D.ELEMENTS[i] + ' 0자'; }).join(', ') +
          ' (전체 ' + elements.total + '자 중).',
        detail: zero.map(function (i) { return ELEMENT_ZERO[i]; }).join(' ')
      });
    }

    if (relations.top.length) {
      out.push({
        kind: 'tenGod',
        text: '가장 자주 나타난 십신은 ' + relations.top.map(function (t) { return t.name + ' ' + t.count + '회'; }).join(', ') +
          '입니다. 전통 해석에서는 ' + withGwa(relations.top.map(function (t) { return D.TEN_GOD_KEYWORDS[t.index]; }).join(', ')) + ' 연결합니다.',
        detail: relations.top.map(function (t) { return TEN_GOD_SUMMARY[t.index]; }).join(' ')
      });
    }
    return out;
  }


  /* =====================================================================
   * 쉬운말 풀이 explain(): 초등학생도 알아듣는 해요체. 결과에 나온 값으로 문장을 조합한다.
   * 한 문장 40자 이내, 옛 용어는 괄호 안에만 쓴다. (위의 interpret()는 기존 형식 유지용. 화면은 explain()을 쓴다.)
   * ===================================================================== */
  var EASY_DISCLAIMER = '이 풀이는 재미와 참고용이에요. 앞날을 정해 주는 글이 아니에요. ' +
    '큰 결정은 믿을 만한 어른과 함께 의논해요.';

  var EL_NAME = ['나무(목)', '불(화)', '흙(토)', '쇠(금)', '물(수)'];
  var EL_SHORT = ['나무', '불', '흙', '쇠', '물'];

  /* 일간 10종: 이름·비유·장점3·조심2·잘 맞는 활동·응원 */
  var EASY_STEM = [
    { name: '갑목', image: '곧게 자라는 큰 나무',
      good: ['목표를 정하면 곧게 나아가요.', '앞에 서서 친구들을 이끄는 힘이 있어요.', '정직하고 올곧은 편이에요.'],
      care: ['한번 정하면 고집이 세 보일 수 있어요.', '남의 말도 한 번 들어 보면 좋아요.'],
      fit: '팀 이끌기, 야외 운동, 새 일 시작하기',
      cheer: '큰 나무는 천천히 자라도 하늘에 닿아요. 지금처럼 쑥쑥 자라요!' },
    { name: '을목', image: '바람에 살랑이는 풀과 덩굴',
      good: ['어떤 자리에서도 부드럽게 어울려요.', '어려운 일도 방법을 바꿔 가며 해내요.', '사람 마음을 섬세하게 살펴요.'],
      care: ['남에게 맞추다 내 마음을 숨길 수 있어요.', '"싫어요"라고 말하는 연습도 좋아요.'],
      fit: '친구 사귀기, 식물 가꾸기, 그림 그리기',
      cheer: '풀은 밟혀도 다시 일어나요. 부드러움이 바로 내 힘이에요!' },
    { name: '병화', image: '세상을 환하게 비추는 해님',
      good: ['있기만 해도 분위기가 밝아져요.', '마음을 솔직하게 표현해요.', '새로운 일에 신나게 뛰어들어요.'],
      care: ['너무 빨리 달려서 쉽게 지칠 수 있어요.', '가끔은 친구에게 무대를 양보해 봐요.'],
      fit: '발표, 공연, 응원단',
      cheer: '해님은 말없이 떠올라도 모두를 데워요. 오늘도 환하게 빛나요!' },
    { name: '정화', image: '어둠 속에서 조용히 빛나는 촛불',
      good: ['좋아하는 것에 오래 집중해요.', '마음이 따뜻하고 정이 많아요.', '작은 부분까지 꼼꼼하게 챙겨요.'],
      care: ['걱정을 속으로만 끙끙 앓을 수 있어요.', '가끔은 고개를 들어 멀리 바라봐요.'],
      fit: '만들기, 요리, 악기 연주',
      cheer: '촛불 하나로도 방이 환해져요. 작은 빛도 정말 소중해요!' },
    { name: '무토', image: '듬직하게 서 있는 큰 산',
      good: ['믿음직해서 친구들이 기대요.', '쉽게 흔들리지 않고 끈기가 있어요.', '여러 의견을 품는 넓은 마음이 있어요.'],
      care: ['변화를 천천히 받아들여 느려 보일 수 있어요.', '속마음은 말로 꺼내야 남이 알아요.'],
      fit: '모둠장 맡기, 오래 하는 공부, 등산',
      cheer: '산은 서두르지 않아도 늘 든든해요. 지금 모습이 참 멋져요!' },
    { name: '기토', image: '씨앗을 키우는 부드러운 밭의 흙',
      good: ['사람과 일을 잘 돌보고 키워요.', '꼼꼼하고 알차게 계획을 세워요.', '참을성이 있고 따뜻해요.'],
      care: ['남을 챙기다 나를 잊을 수 있어요.', '걱정은 혼자 안지 말고 나눠 봐요.'],
      fit: '텃밭 가꾸기, 정리하기, 계획표 만들기',
      cheer: '좋은 흙이 있어야 꽃이 피어요. 내 정성이 많은 걸 키워요!' },
    { name: '경금', image: '단단한 바위와 큰 쇠',
      good: ['옳고 그름이 분명하고 의리가 있어요.', '정해야 할 때 용감하게 정해요.', '시작한 일은 끝까지 밀고 가요.'],
      care: ['말이 곧아서 친구가 놀랄 수 있어요.', '부드럽게 말할 방법을 한 번 더 생각해요.'],
      fit: '태권도, 달리기, 토론',
      cheer: '단단한 쇠도 다듬을수록 빛나요. 곧은 마음을 믿어 봐요!' },
    { name: '신금', image: '반짝이는 보석과 작은 바늘',
      good: ['아주 작은 차이도 알아채요.', '깔끔하고 예쁘게 마무리해요.', '나만의 기준과 멋이 있어요.'],
      care: ['완벽하려고 스스로를 몰아붙일 수 있어요.', '"이만하면 잘했어"라고 말해 줘요.'],
      fit: '그림, 공예, 정교한 만들기',
      cheer: '보석은 있는 그대로도 반짝여요. 덜 완벽해도 충분히 빛나요!' },
    { name: '임수', image: '넓게 흐르는 큰 강과 바다',
      good: ['마음이 넓고 생각이 자유로워요.', '새로운 곳에도 잘 적응해요.', '여러 방법을 떠올리는 상상력이 커요.'],
      care: ['생각만 하다 시작이 늦을 수 있어요.', '방향을 정하고 한 걸음 먼저 움직여 봐요.'],
      fit: '여행, 책 읽기, 이야기 짓기',
      cheer: '강물은 돌아가도 바다에 닿아요. 내 속도로 흘러가면 돼요!' },
    { name: '계수', image: '살며시 내리는 빗방울과 맑은 이슬',
      good: ['눈치가 빠르고 관찰을 잘해요.', '조용하지만 생각이 깊어요.', '남의 마음을 잘 느껴요.'],
      care: ['생각이 많아 행동이 늦어질 수 있어요.', '지칠 땐 혼자 쉬는 시간을 가져요.'],
      fit: '관찰 일기, 과학 실험, 조용한 독서',
      cheer: '이슬은 작아도 풀잎을 살려요. 조용한 마음도 큰 힘이 돼요!' }
  ];

  /* 오행 5종: 가장 많을 때 / 겉글자에 없을 때 / 균형 팁 */
  var EASY_EL = [
    { what: '자라고 시작하는 힘',
      high: '새로 시작하려는 힘이 잘 보여요.', low: '시작하는 힘은 조용한 편이에요.',
      tipHigh: '하나를 골라 끝까지 마무리해 봐요.', tipLow: '숲길을 걷거나 화분을 키워 봐요.' },
    { what: '밝게 표현하는 힘',
      high: '마음이 뜨겁고 마음을 잘 드러내는 편이에요.', low: '마음을 겉으로 꺼내는 건 서툴 수 있어요.',
      tipHigh: '숨 고르기와 일찍 자기로 쉬어 가요.', tipLow: '오늘 느낀 걸 한 줄씩 적어 봐요.' },
    { what: '든든하게 중심을 잡는 힘',
      high: '믿음직하고 차분한 모습이 잘 보여요.', low: '중심 잡는 힘은 가벼운 편이에요.',
      tipHigh: '가끔 안 가 본 길로 걸어 봐요.', tipLow: '자는 시간, 밥 먹는 시간을 정해 봐요.' },
    { what: '판단하고 정리하는 힘',
      high: '옳고 그름을 또렷이 가르는 힘이 보여요.', low: '고르고 정리하는 힘은 조용한 편이에요.',
      tipHigh: '"이런 방법도 있겠다" 하고 여유를 둬요.', tipLow: '할 일에 1, 2, 3 순서를 붙여 봐요.' },
    { what: '생각하고 흘러가는 힘',
      high: '생각이 깊고 상상이 풍부한 편이에요.', low: '한 박자 쉬어 가는 힘은 적은 편이에요.',
      tipHigh: '생각이 많으면 메모하고 하나만 해 봐요.', tipLow: '하루 10분은 멍하게 쉬어 봐요.' }
  ];

  /* 십신 10종: 쉬운 역할 이름, 짧은 이름, 설명 한 문장 */
  var EASY_GOD = [
    { role: '나와 닮은 단짝 친구', short: '단짝 친구', say: '내 방식대로 스스로 서려는 마음과 이어져요.' },
    { role: '함께 달리는 라이벌 친구', short: '라이벌 친구', say: '함께 겨루며 힘을 키우는 모습과 이어져요.' },
    { role: '좋아하는 걸 나누는 요리사', short: '요리사', say: '즐기는 일을 꾸준히 이어 가는 힘이에요.' },
    { role: '왜냐고 묻는 아이디어 대장', short: '아이디어 대장', say: '늘 하던 방식을 바꿔 보는 힘이에요.' },
    { role: '기회를 찾아 다니는 탐험가', short: '탐험가', say: '넓게 둘러보고 활동을 넓히는 힘이에요.' },
    { role: '차근차근 꾸리는 살림꾼', short: '살림꾼', say: '계획을 세워 하나씩 쌓는 힘이에요.' },
    { role: '도전 과제를 내주는 코치', short: '코치', say: '어려운 숙제를 맡아 해내 보는 힘이에요.' },
    { role: '규칙을 알려 주는 담임 선생님', short: '담임 선생님', say: '약속과 질서를 지키며 믿음을 쌓는 힘이에요.' },
    { role: '남다른 걸 알려 주는 박사님', short: '박사님', say: '남과 다른 눈으로 깊이 파고드는 힘이에요.' },
    { role: '따뜻하게 돌봐 주는 어른', short: '돌봐 주는 어른', say: '배우고 도움을 받아 든든해지는 힘이에요.' }
  ];

  /* 태어난 시: 위 글자 10 + 아랫글자 12(때 + 모습) */
  var HOUR_STEM = [
    '위 글자 갑(甲)에는 앞장서려는 마음이 담겼다고 봐요.',
    '위 글자 을(乙)에는 두루 어울리려는 마음이 담겼다고 봐요.',
    '위 글자 병(丙)에는 환히 드러내려는 마음이 담겼다고 봐요.',
    '위 글자 정(丁)에는 한곳에 정성을 쏟는 마음이 담겼다고 봐요.',
    '위 글자 무(戊)에는 든든히 버티려는 마음이 담겼다고 봐요.',
    '위 글자 기(己)에는 곁을 돌보려는 마음이 담겼다고 봐요.',
    '위 글자 경(庚)에는 딱 잘라 정하려는 마음이 담겼다고 봐요.',
    '위 글자 신(辛)에는 깔끔히 다듬으려는 마음이 담겼다고 봐요.',
    '위 글자 임(壬)에는 넓게 둘러보려는 마음이 담겼다고 봐요.',
    '위 글자 계(癸)에는 조용히 살피려는 마음이 담겼다고 봐요.'
  ];
  var HOUR_BRANCH = [
    ['아래 글자 자(子)는 쥐의 때, 깊은 밤이에요.', '조용히 생각을 키우는 모습으로 읽어요.'],
    ['아래 글자 축(丑)은 소의 때, 새벽 전이에요.', '묵묵히 차곡차곡 쌓는 모습으로 읽어요.'],
    ['아래 글자 인(寅)은 호랑이의 때, 이른 새벽이에요.', '먼저 일어나 길을 여는 모습으로 읽어요.'],
    ['아래 글자 묘(卯)는 토끼의 때, 해 뜰 무렵이에요.', '새싹처럼 산뜻하게 시작하는 모습으로 읽어요.'],
    ['아래 글자 진(辰)은 용의 때, 아침이에요.', '큰 꿈을 품고 준비하는 모습으로 읽어요.'],
    ['아래 글자 사(巳)는 뱀의 때, 늦은 아침이에요.', '재빠르게 배우고 익히는 모습으로 읽어요.'],
    ['아래 글자 오(午)는 말의 때, 한낮이에요.', '힘차게 움직이며 드러내는 모습으로 읽어요.'],
    ['아래 글자 미(未)는 양의 때, 이른 오후예요.', '느긋하게 곁을 챙기는 모습으로 읽어요.'],
    ['아래 글자 신(申)은 원숭이의 때, 늦은 오후예요.', '재치 있게 새 방법을 찾는 모습으로 읽어요.'],
    ['아래 글자 유(酉)는 닭의 때, 해 질 무렵이에요.', '하루를 깔끔히 매듭짓는 모습으로 읽어요.'],
    ['아래 글자 술(戌)은 개의 때, 저녁이에요.', '믿음직하게 자리를 지키는 모습으로 읽어요.'],
    ['아래 글자 해(亥)는 돼지의 때, 밤이에요.', '넉넉히 쉬며 마음을 채우는 모습으로 읽어요.']
  ];

  /* 힘의 세기: 단계 3(0 가벼움, 1 알맞음, 2 넉넉함) + 시 기여 3 + 시각 모름 안내 2 */
  var STRENGTH_LEVEL = [
    ['나를 받쳐 주는 힘은 가벼운 편으로 읽어요.', '주변과 힘을 모을 때 더 편해질 수 있어요.'],
    ['나를 받쳐 주는 힘은 알맞은 편으로 읽어요.', '혼자서도, 함께해도 편안하게 어울려요.'],
    ['나를 받쳐 주는 힘은 넉넉한 편으로 읽어요.', '내 생각대로 밀고 가는 힘이 큰 모양이에요.']
  ];
  var STRENGTH_HOUR = [
    '태어난 시에서는 힘을 보태는 곳이 안 보여요.',
    '태어난 시에서 힘을 보태는 곳이 한 군데 보여요.',
    '태어난 시에서 힘을 보태는 곳이 두 군데 보여요.'
  ];
  var STRENGTH_UNTIMED = ['시각을 몰라서 대강 짐작한 거예요.', '시각을 몰라서 지금은 하나로 정하지 않을게요.'];
  var STRENGTH_RANGE = ['가벼운 편과 알맞은 편 사이에 걸쳐 있어요.', '알맞은 편과 넉넉한 편 사이에 걸쳐 있어요.'];
  var STRENGTH_MONTH = [
    '태어난 달이 나와 같은 기운이라 힘을 크게 보태요.',
    '태어난 달이 나를 돕는 기운이라 힘을 보태요.',
    '태어난 달은 나와 다른 기운이에요.'
  ];

  /* 계절 4: 봄 寅卯辰, 여름 巳午未, 가을 申酉戌, 겨울 亥子丑 */
  var SEASON = [
    { name: '봄', say: '봄은 새싹이 돋는 때라 시작하는 힘과 이어져요.' },
    { name: '여름', say: '여름은 해가 뜨거운 때라 펼치는 힘과 이어져요.' },
    { name: '가을', say: '가을은 열매를 거두는 때라 매듭짓는 힘과 이어져요.' },
    { name: '겨울', say: '겨울은 씨앗이 쉬는 때라 모으는 힘과 이어져요.' }
  ];

  /* 대운의 기운이 일간과 맺는 관계 (0 같음, 1 내가 낳음, 2 내가 다룸, 3 나를 다듬음, 4 나를 도움). 같은 관계가 또 나오면 두 번째 문장을 쓴다. */
  var DW_REL = [
    { stem: ['나와 같은 기운이라 친구가 곁에 오는 때예요.', '나와 닮은 힘이 다시 곁에 머무는 때예요.'],
      tip: ['남과 비교는 줄이고 나답게 지내요.', '내 속도를 지키며 함께 걸어 봐요.'], br: '나와 비슷한 힘을 보태 줘요.' },
    { stem: ['내가 만들어 내는 기운이에요.', '내 솜씨가 밖으로 나오는 기운이에요.'],
      tip: ['표현하고 만드는 활동이 어울리는 때예요.', '그리고 쓰고 만드는 일이 잘 어울려요.'], br: '내가 꺼내 쓸 재료가 돼요.' },
    { stem: ['내가 다루고 가꾸는 기운이에요.', '내 손으로 챙기는 기운이 다시 와요.'],
      tip: ['계획하고 챙기는 일이 눈에 띄는 때예요.', '작은 계획표를 써 보면 좋아요.'], br: '챙기고 가꿀 일과 이어져요.' },
    { stem: ['나를 다듬어 주는 기운이에요.', '나를 단단하게 하는 기운이 다시 와요.'],
      tip: ['규칙과 새 도전을 만나기 쉬운 때로 봐요.', '조금 빡빡해도 크는 연습으로 여겨 봐요.'], br: '나를 튼튼하게 키우는 숙제와 이어져요.' },
    { stem: ['나를 도와주는 기운이에요.', '나를 감싸 주는 기운이 다시 와요.'],
      tip: ['배우고 도움받기 좋은 때로 봐요.', '모르는 건 편하게 물어봐요.'], br: '나를 받쳐 주는 힘이 돼요.' }
  ];

  /* 받침에 따른 조사 */
  function jong(w) { var c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3) ? ((c - 0xAC00) % 28) : 0; }
  function eun(w) { return w + (jong(w) ? '은' : '는'); }
  function iga(w) { return w + (jong(w) ? '이' : '가'); }
  function ieyo(w) { return w + (jong(w) ? '이에요' : '예요'); }
  function pil(p) { return D.STEMS_KO[p.stemIndex] + D.BRANCHES_KO[p.branchIndex]; }
  function S_text(p) { return D.STEMS[p.stemIndex] + D.BRANCHES[p.branchIndex]; }
  /* 한글 이름(한자) + 한글 이름 받침에 맞춘 조사 */
  function hz(ko, hanja, withJong, noJong) { return ko + '(' + hanja + ')' + (jong(ko) ? withJong : noJong); }
  function pilHz(p, a, b) { return hz(pil(p), S_text(p), a, b); }
  function godHz(i, a, b) { return hz(EASY_GOD[i].role, D.TEN_GODS[i], a, b); }

  /* ---------- 설계(basic-design.md) 계산 도우미 ---------- */
  /* 힘의 세기: 달 점수(같음 3·도움 2) + 뿌리(아랫글자 겉 오행 또는 숨은 보조 글자에 내 오행, 자리당 1) + 해·달·시 윗글자(같음·도움 자리당 1) */
  function getDayStrength(chart) {
    var e = D.STEM_ELEMENT[chart.day.stemIndex], p = (e + 4) % 5;
    function rootOf(pl) {
      if (!pl) return 0;
      var b = pl.branchIndex;
      if (D.BRANCH_ELEMENT[b] === e) return 1;
      return D.HIDDEN_STEMS[b].slice(1).some(function (s) { return D.STEM_ELEMENT[s] === e; }) ? 1 : 0;
    }
    function stemOf(pl) {
      if (!pl) return 0;
      var se = D.STEM_ELEMENT[pl.stemIndex];
      return se === e || se === p ? 1 : 0;
    }
    var me = D.BRANCH_ELEMENT[chart.month.branchIndex];
    var month = me === e ? 3 : (me === p ? 2 : 0);
    var roots = rootOf(chart.year) + rootOf(chart.month) + rootOf(chart.day);
    var stems = stemOf(chart.year) + stemOf(chart.month);
    var base = month + roots + stems;
    var hourPoints = chart.hour ? rootOf(chart.hour) + stemOf(chart.hour) : null;
    var score = chart.hour ? base + hourPoints : null;
    var range = chart.hour ? [score, score] : [base, base + 2];
    var lo = strengthLevel(range[0]), hi = strengthLevel(range[1]);
    return {
      score: score, level: lo === hi ? lo : null, range: range, hourPoints: hourPoints,
      month: month, roots: roots + (chart.hour ? rootOf(chart.hour) : 0), stems: stems + (chart.hour ? stemOf(chart.hour) : 0)
    };
  }
  function strengthLevel(n) { return n <= 2 ? 0 : (n <= 5 ? 1 : 2); }
  /* 0 봄, 1 여름, 2 가을, 3 겨울 */
  function getBirthSeason(branchIndex) {
    if (branchIndex >= 2 && branchIndex <= 4) return 0;
    if (branchIndex >= 5 && branchIndex <= 7) return 1;
    if (branchIndex >= 8 && branchIndex <= 10) return 2;
    return 3;
  }
  /* 가장 많은 오행(동률 전부)과 0개인 오행 전부 */
  function getElementExtremes(counts) {
    if (!Array.isArray(counts) || counts.length !== 5) return { max: [], zero: [], maxCount: 0 };
    var m = Math.max.apply(null, counts);
    var max = [], zero = [];
    counts.forEach(function (n, i) { if (m > 0 && n === m) max.push(i); if (n === 0) zero.push(i); });
    return { max: max, zero: zero, maxCount: m };
  }
  /* 십신: 양수만, 횟수 내림차순, 같으면 인덱스 오름차순 */
  function rankTenGods(counts) {
    return (counts || []).map(function (n, i) { return { index: i, name: D.TEN_GODS[i], count: n }; })
      .filter(function (t) { return t.count > 0; })
      .sort(function (a, b) { return b.count - a.count || a.index - b.index; });
  }

  function explain(chart, elements, relations, daewoon) {
    var out = [];
    function add(kind, title, text, detail) { out.push({ kind: kind, title: title, text: text, detail: detail || '' }); }
    if (!chart || !chart.day || !elements || !relations) {
      add('disclaimer', '풀이를 만들지 못했어요', '계산 결과가 모자라서 풀이를 만들지 못했어요. 다시 계산해 주세요.', '');
      return out;
    }
    var ds = chart.day.stemIndex, de = D.STEM_ELEMENT[ds], st = EASY_STEM[ds];
    var names = [['year', '해'], ['month', '달'], ['day', '날'], ['hour', '시']]
      .filter(function (n) { return chart[n[0]]; });
    var nChars = names.length * 2;
    var nKo = nChars === 8 ? '여덟' : (nChars === 6 ? '여섯' : String(nChars));

    add('intro', '사주가 뭐예요?',
      '사주는 태어난 해·달·날·시로 나를 살펴보는 옛 이야기예요.',
      '기둥마다 글자가 두 개씩, 모두 ' + nChars + '글자예요. ' +
      '위 글자는 하늘의 기운(천간)이에요. 아래 글자는 땅의 기운(지지)이에요. ' +
      '정답이 아니라 나를 돌아보는 거울로 봐 주세요.');

    add('myFour', '내 사주 ' + nKo + ' 글자',
      '태어난 ' + names.map(function (n) { return n[1]; }).join('·') + '의 글자는 ' +
        ieyo(names.map(function (n) { return pil(chart[n[0]]); }).join(', ')) + '.' +
        (chart.hour ? '' : ' 태어난 시를 몰라서 세 기둥만 봤어요.'),
      '한자로는 ' + names.map(function (n) { return pil(chart[n[0]]) + '(' + S_text(chart[n[0]]) + ')'; }).join(', ') + '예요.');

    add('dayStem', '나를 나타내는 글자(일간)',
      '나를 나타내는 글자는 ' + hz(D.STEMS_KO[ds], D.STEMS[ds], '이에요.', '예요.') +
      ' 이름은 ' + ieyo(st.name) + '. "' + st.image + '"에 빗대요.',
      '태어난 날의 위 글자가 바로 나를 나타내요. 이 글자는 ' + EL_NAME[de] + ' 기운이에요. 풀이는 이 글자에서 시작해요.');

    /* 태어난 시가 보여 주는 모습 (시각을 모르면 생략) */
    if (chart.hour) {
      var h = chart.hour;
      add('birthHour', '태어난 시가 보여 주는 모습',
        '태어난 시의 글자는 ' + pilHz(h, '이에요.', '예요.') + ' ' + HOUR_STEM[h.stemIndex] + ' ' +
          HOUR_BRANCH[h.branchIndex][0] + ' ' + HOUR_BRANCH[h.branchIndex][1],
        '태어난 시는 속마음과 바라는 모습을 볼 때 살펴봐요.');
    }

    /* 나를 받쳐 주는 힘 */
    var sg = getDayStrength(chart), sText;
    if (chart.hour) {
      sText = STRENGTH_LEVEL[sg.level].concat(STRENGTH_HOUR[sg.hourPoints]).join(' ');
    } else if (sg.level !== null) {
      sText = [STRENGTH_LEVEL[sg.level][0], STRENGTH_UNTIMED[0], STRENGTH_LEVEL[sg.level][1]].join(' ');
    } else {
      sText = [STRENGTH_UNTIMED[1], STRENGTH_RANGE[strengthLevel(sg.range[0])], '태어난 시를 알면 더 또렷하게 볼 수 있어요.'].join(' ');
    }
    add('dayStrength', '나를 받쳐 주는 힘(신강·신약)', sText,
      STRENGTH_MONTH[sg.month === 3 ? 0 : (sg.month === 2 ? 1 : 2)] + ' ' +
      (sg.roots ? '아래 글자 중 나와 통하는 곳은 ' + sg.roots + '군데예요.' : '아래 글자 중 나와 통하는 곳은 안 보여요.') + ' ' +
      (sg.stems ? '다른 위 글자 중 나를 돕는 곳은 ' + sg.stems + '군데예요.' : '다른 위 글자 중 나를 돕는 곳은 안 보여요.') +
      ' 힘이 크든 작든 좋고 나쁨은 없어요.');

    /* 태어난 달의 계절 */
    var mb = chart.month.branchIndex, se = SEASON[getBirthSeason(mb)];
    add('birthSeason', '태어난 달의 계절',
      '태어난 달의 아래 글자 ' + hz(D.BRANCHES_KO[mb], D.BRANCHES[mb], '은', '는') + ' ' + se.name + '을 가리켜요. ' + se.say,
      '사주의 달은 달력의 달과 조금 달라요. 계절의 마디(절기)로 달을 나눠요.');

    add('dayStemGood', st.name + '의 장점 세 가지', st.good.join(' '), '');
    add('dayStemCare', '살짝 조심할 점', st.care.join(' '), '');
    add('dayStemFit', '잘 맞는 활동', st.fit + ' 같은 활동이 잘 어울려요.', '');
    add('dayStemCheer', '응원 한마디', st.cheer, '');

    /* 다섯 기운 */
    var c = elements.counts;
    var hasCounts = Array.isArray(c) && c.length === 5 && c.some(function (n) { return n > 0; });
    var ex = hasCounts ? getElementExtremes(c) : { max: [], zero: [] };
    add('elementIntro', '다섯 기운(오행)이 뭐예요?',
      '내 사주의 글자를 나무·불·흙·쇠·물 다섯 기운으로 나눠 봐요. ' +
        (hasCounts ? c.map(function (n, i) { return EL_SHORT[i] + ' ' + n + '개'; }).join(', ') + '가 있어요.'
          : '이번에는 기운의 개수를 세지 못했어요.'),
      '많거나 적다고 나쁜 게 아니에요. 어떤 기운이 두드러지는지 보는 거예요.');
    if (ex.max.length) {
      add('elementHigh', ex.max.length > 1 ? '가장 많이 보이는 기운들' : '가장 많이 보이는 기운',
        ex.max.map(function (i, k) {
          return EL_NAME[i] + ' 기운' + (k ? '도 ' + c[i] + '개로 똑같이 많아요. ' : '이 ' + c[i] + '개로 가장 많아요. ') + EASY_EL[i].high;
        }).join(' '),
        '균형 팁이에요. ' + ex.max.map(function (i) { return EASY_EL[i].tipHigh; }).join(' '));
    }
    if (ex.zero.length) {
      add('elementZero', '겉글자에 없는 기운',
        ex.zero.map(function (i, k) {
          return EL_NAME[i] + ' 기운' + (k ? '도 겉글자에서 안 보여요. ' : '은 겉으로 보이는 글자에 없어요. ') + EASY_EL[i].low;
        }).join(' '),
        '균형 팁이에요. ' + ex.zero.map(function (i) { return EASY_EL[i].tipLow; }).join(' '));
    }

    /* 자주 보이는 역할: 상위 2개 + 나머지 */
    var ranked = rankTenGods(relations.counts);
    var tops = ranked.slice(0, 2), others = ranked.slice(2);
    if (tops.length) {
      var t0 = tops[0], t1 = tops[1];
      add('tenGod', '자주 보이는 역할(십신)',
        '사주 글자와 나의 사이를 주변 역할로 빗대 봐요. ' +
          godHz(t0.index, '이', '가') + ' ' + t0.count + '번으로 가장 많아요.' +
          (t1 ? ' ' + godHz(t1.index, '도', '도') + ' ' + t1.count + (t1.count === t0.count ? '번으로 똑같이 많아요.' : '번 보여요.') : ''),
        tops.map(function (t) { return eun(EASY_GOD[t.index].short) + ' ' + EASY_GOD[t.index].say; }).join(' '));
      if (others.length) {
        var ends = ['도 보여요.', '도 들어 있어요.', '도 함께 있어요.'], chunks = [];
        for (var k = 0; k < others.length; k += 2) {
          chunks.push(others.slice(k, k + 2).map(function (t) { return EASY_GOD[t.index].short + '(' + t.name + ')'; }).join(', ') + ends[(k / 2) % 3]);
        }
        add('tenGodOthers', '그 밖에 보이는 역할', '이 밖에도 이런 역할이 있어요. ' + chunks.join(' '), '');
      }
    }

    /* 10년 흐름 */
    if (daewoon && daewoon.items && daewoon.items.length) {
      var start = daewoon.startAge, used = [0, 0, 0, 0, 0];
      add('daewoonIntro', '10년마다 바뀌는 흐름(대운)',
        '10년마다 바뀌는 흐름을 인생의 계절에 빗대요.' +
        (start === null || start === undefined ? ' 시각을 몰라서 시작 나이는 알 수 없어요.' : ' 내 첫 계절은 ' + start + '세 무렵에 시작해요.'),
        '좋고 나쁜 계절은 따로 없어요. 계절에 맞게 준비하는 데 쓰는 이야기예요.');
      daewoon.items.forEach(function (it) {
        var sE = D.STEM_ELEMENT[it.pillar.stemIndex], bE = D.BRANCH_ELEMENT[it.pillar.branchIndex];
        var rs = (sE - de + 5) % 5, rb = (bE - de + 5) % 5, v = used[rs]++ % 2;
        var when = it.startAge === null ? it.k + '번째 계절' : it.startAge + '~' + it.endAge + '세 계절';
        add('daewoonItem', when + ' · ' + pil(it.pillar),
          '이 계절의 글자는 ' + pilHz(it.pillar, '이에요.', '예요.') + ' ' +
          '위 글자 ' + hz(D.STEMS_KO[it.pillar.stemIndex], D.STEMS[it.pillar.stemIndex], '은', '는') + ' ' + EL_SHORT[sE] + ' 기운이에요. ' +
          DW_REL[rs].stem[v] + ' ' + DW_REL[rs].tip[v],
          '아래 글자 ' + hz(D.BRANCHES_KO[it.pillar.branchIndex], D.BRANCHES[it.pillar.branchIndex], '은', '는') + ' ' + EL_SHORT[bE] + ' 기운이에요. ' + DW_REL[rb].br);
      });
    }

    add('disclaimer', '재미와 참고용이에요', EASY_DISCLAIMER, '');
    return out;
  }

  /* ---------- 올해·내년 운세 (자체 작성, 십신 10종 순서: 비견 겁재 식신 상관 편재 정재 편관 정관 편인 정인) ---------- */
  var Y_WEATHER = [
    '올해는 친구 같은 맑은 날이 많아요.', '올해는 바람이 센 운동장 같은 해예요.',
    '올해는 따뜻한 햇살이 드는 해예요.', '올해는 번개처럼 아이디어가 튀는 해예요.',
    '올해는 장터처럼 북적이는 해예요.', '올해는 열매를 맺는 가을 같은 해예요.',
    '올해는 구름 낀 시험 기간 같은 해예요.', '올해는 규칙이 잘 지켜지는 맑은 날 같아요.',
    '올해는 비 내리는 조용한 도서관 같아요.', '올해는 포근한 이불 같은 해예요.'
  ];
  var Y_GUEST = [
    '친구 같은 손님이 자주 찾아와요.', '겨루기 좋아하는 손님이 찾아와요.',
    '맛있는 간식 손님이 찾아와요.', '톡톡 튀는 말솜씨 손님이 찾아와요.',
    '새로운 기회 손님이 불쑥 찾아와요.', '꼼꼼한 살림꾼 손님이 찾아와요.',
    '숙제 같은 손님이 찾아와요.', '예의 바른 선생님 손님이 찾아와요.',
    '호기심 많은 손님이 찾아와요.', '도와줄 어른을 만날 수도 있어요.'
  ];
  var Y_GOOD = [
    '내 중심을 단단히 세우기 좋아요.', '친구와 힘을 모으면 든든해요.',
    '내 솜씨를 꾸준히 보여 주기 좋아요.', '새로운 방법을 해 보기 좋아요.',
    '새로운 곳에 도전해 보기 좋아요.', '계획을 세워 차곡차곡 하기 좋아요.',
    '어려운 과제로 실력을 키우기 좋아요.', '믿음을 쌓고 책임을 다하기 좋아요.',
    '혼자 깊이 공부하기 좋아요.', '배우고 도움받기 좋아요.'
  ];
  var Y_CARE = [
    '내 고집만 세우지 않게 조심해요.', '친구와 비교하면 마음이 힘들 수 있어요.',
    '편한 쪽으로만 가지 않게 조심해요.', '말이 앞서면 오해가 생길 수 있어요.',
    '여기저기 벌이다 지칠 수 있어요.', '너무 아끼다 기회를 놓칠 수 있어요.',
    '부담이 크면 나눠서 해 봐요.', '규칙에 너무 매이지 않게 해요.',
    '생각만 길어지지 않게 해요.', '도움만 기다리지 않게 해요.'
  ];
  var M_GOOD = [
    '내 마음의 중심을 잡기 좋은 달이에요.', '친구와 힘을 합치면 든든한 달이에요.',
    '내 솜씨를 보여 주기 좋은 달이에요.', '새 방법을 해 보기 좋은 달이에요.',
    '새로운 곳을 둘러보기 좋은 달이에요.', '계획대로 차근차근 하기 좋은 달이에요.',
    '어려운 숙제를 해내 보는 달이에요.', '약속을 잘 지키면 빛나는 달이에요.',
    '혼자 공부하기 좋은 달이에요.', '도움을 받고 배우기 좋은 달이에요.'
  ];
  var M_CARE = [
    '고집이 세지지 않게 조심해요.', '친구와 겨루지 않게 조심해요.',
    '느긋하다 미루지 않게 조심해요.', '말이 지나치지 않게 조심해요.',
    '욕심내다 지치지 않게 조심해요.', '너무 망설이지 않게 조심해요.',
    '부담은 나눠서 풀어 봐요.', '규칙에 너무 매이지 않게 해요.',
    '생각만 길어지지 않게 해요.', '기대기만 하지 않게 해요.'
  ];
  var M_KEYWORD = ['든든함', '함께하기', '솜씨 뽐내기', '새 시도', '도전', '차근차근', '큰 숙제', '믿음 쌓기', '깊이 공부', '도움받기'];
  var M_KEYWORD2 = ['중심 잡기', '힘 합치기', '재주 펼치기', '아이디어', '새 길 찾기', '꼼꼼 챙기기', '실력 키우기', '약속 지키기', '조용한 생각', '고마움 배우기'];
  /* 열두 절기(입춘~소한) 쉬운 설명과 계절 문장 */
  var TERM_EASY = ['봄이 시작되는 때', '개구리가 깨어나는 때', '하늘이 맑아지는 때', '여름이 시작되는 때', '씨앗을 뿌리는 때', '더위가 시작되는 때',
    '가을이 시작되는 때', '이슬이 맺히는 때', '찬 이슬이 내리는 때', '겨울이 시작되는 때', '눈이 많이 오는 때', '작은 추위가 오는 때'];
  var M_SEASON = [
    '이제 막 싹이 트는 봄이 시작돼요.', '개구리도 깨어나는 포근한 봄이에요.', '맑은 하늘 아래 꽃이 활짝 피어요.',
    '초록빛이 짙어지는 여름의 문턱이에요.', '씨앗을 뿌리고 햇볕이 쨍쨍한 때예요.', '무더위가 시작되니 물을 자주 마셔요.',
    '아직 덥지만 가을이 살짝 다가와요.', '이슬이 맺히고 바람이 시원해져요.', '찬 이슬이 내리고 단풍이 물들어요.',
    '찬바람이 불며 겨울이 문을 두드려요.', '함박눈이 내릴 만큼 추운 때예요.', '작은 추위가 오니 따뜻하게 입어요.'
  ];
  var REL_YEAR = {
    chung: '내가 태어난 날의 기운과 부딪혀서 변화가 있을 수 있어요.',
    hap: '내가 태어난 날의 기운과 손을 잡아서 편안해요.',
    same: '내가 태어난 날의 기운과 비슷해서 편안하고 익숙해요.'
  };
  var REL_MONTH = {
    chung: '마음이 흔들리면 잠깐 쉬어 가요.',
    hap: '사람들과 어울리기 편한 달이에요.',
    same: '익숙한 일부터 하면 편해요.'
  };
  var MONTH_FILL = [
    function (n) { return '나에게 부족했던 ' + n + '의 기운이 채워져요.'; },
    function (n) { return n + '의 기운이 들어와 마음이 든든해져요.'; },
    function (n) { return '모자랐던 ' + n + '의 기운을 얻는 달이에요.'; }
  ];
  var MONTH_ADD = [
    function (n) { return n + '의 기운이 많아져서 마음을 차분히 해요.'; },
    function (n) { return '이미 많은 ' + n + '의 기운은 나눠 쓰면 좋아요.'; },
    function (n) { return n + '의 기운이 넘치니 천천히 고르게 써요.'; }
  ];

  function firstEffect(list, effect) {
    for (var i = 0; i < list.length; i++) if (list[i].effect === effect) return list[i];
    return null;
  }
  // 해: 한 문장. 달: 같은 기운이 여러 달에 나오면 문장 모양을 돌려 가며 쓴다(같은 문장 최대 2회). seen은 12달 동안 쓴 횟수 기록.
  function elementSentence(f, month, seen) {
    var fill = firstEffect(f.elements, 'fill'), add = firstEffect(f.elements, 'add');
    if (!month) {
      if (fill) return EL_SHORT[fill.element] + '의 기운 덕에 내게 모자란 곳이 채워져요.';
      if (add) return '이미 많은 ' + EL_SHORT[add.element] + '의 기운이 커지니 나눠 쓰면 좋아요.';
      return '내 사주의 균형을 크게 흔들지 않아요.';
    }
    var hit = fill || add;
    if (!hit) return '';
    var key = (fill ? 'f' : 'a') + hit.element, n = seen[key] || 0;
    seen[key] = n + 1;
    return (fill ? MONTH_FILL : MONTH_ADD)[n % 3](EL_SHORT[hit.element]);
  }

  /* 세운·월운 계산 결과(saju.getFortune의 value) → 해 4~6문장 + 달별 2~3문장·키워드 */
  function fortune(f) {
    var sg = f.stemGod.index, bg = f.branchGod.index;
    var ys = [Y_WEATHER[sg], Y_GUEST[bg], Y_GOOD[sg], elementSentence(f, false)];
    if (f.dayBranchRelation) ys.push(REL_YEAR[f.dayBranchRelation]);
    ys.push(Y_CARE[sg]);
    var seen = {}, kwSeen = {};
    var months = f.months.map(function (m) {
      var msg = m.stemGod.index, mbg = m.branchGod.index;
      var second = m.dayBranchRelation ? REL_MONTH[m.dayBranchRelation] : (elementSentence(m, true, seen) || M_CARE[mbg]);
      var kn = kwSeen[msg] || 0; kwSeen[msg] = kn + 1;
      return {
        index: m.index, termEasy: TERM_EASY[m.index], keyword: (kn ? M_KEYWORD2 : M_KEYWORD)[msg],
        sentences: [M_SEASON[m.index], M_GOOD[msg], second]
      };
    });
    return { year: f.year, yearSentences: ys, yearKeyword: M_KEYWORD[sg], months: months };
  }

  /* ---------- 더 보고 싶은 운세 ---------- */
  var EXTRA_TITLES = Object.freeze({
    compatibility: '나와 잘 맞는 사이(궁합)', wealth: '돈 관리 운(재운)', love: '마음과 친구 운(사랑운)', career: '일과 역할 운(관운)'
  });
  var EXTRA_NOTE = '옛 풀이를 빌린 이야기예요. 재미로 읽고 참고만 해 주세요.';
  var PARTNER_NEEDED = '상대 정보를 넣고 "잘 맞는지 보기" 버튼을 눌러 주세요.';
  var EXTRA_ELEMENTS = ['나무(목)', '불(화)', '흙(토)', '쇠(금)', '물(수)'];
  var EXTRA_PILLARS = { year: '태어난 해', month: '태어난 달', day: '태어난 날', hour: '태어난 시각' };
  var STEM_PAIR_LINES = {
    same: ['나를 나타내는 글자가 서로 같아요.', '닮은 나무 두 그루처럼 편하게 통해요.'],
    generate: ['내가 상대에게 물을 주는 나무 같아요.', '내 기운이 상대를 힘나게 해 줘요.'],
    generated: ['상대가 나에게 물을 주는 나무 같아요.', '상대의 기운이 나를 힘나게 해 줘요.'],
    control: ['내 기운이 상대를 살짝 누르는 사이예요.', '시소처럼 힘을 맞추면 좋아요.'],
    controlled: ['상대의 기운이 나를 살짝 누르는 사이예요.', '시소처럼 힘을 맞추면 좋아요.']
  };

  function extraGroup(title, sentences) { return { title: title, sentences: sentences }; }

  function explainCompatibility(pair) {
    if (!pair) return [extraGroup('', [PARTNER_NEEDED])];
    var good = [], adjust = [], activity;
    var stem = pair.dayMasterRelation;
    var stemGroup = stem === 'control' || stem === 'controlled' ? adjust : good;
    STEM_PAIR_LINES[stem].forEach(function (line) { stemGroup.push(line); });
    pair.fillsSelf.forEach(function (i) { good.push('내게 적은 ' + EXTRA_ELEMENTS[i] + ' 기운을 상대가 채워 줄 수 있어요.'); });
    pair.fillsPartner.forEach(function (i) { good.push('상대에게 적은 ' + EXTRA_ELEMENTS[i] + ' 기운을 내가 채워 줄 수 있어요.'); });
    if (pair.dayBranchRelation === 'hap') good.push('태어난 날의 기운이 서로 잘 어울려요.');
    if (pair.dayBranchRelation === 'same') good.push('태어난 날의 기운이 서로 같아요.');
    if (pair.dayBranchRelation === 'chung') adjust.push('태어난 날의 기운이 서로 부딪히는 편이에요.');
    if (pair.yearBranchRelation === 'hap') good.push('두 사람의 띠가 서로 잘 어울려요.');
    if (pair.yearBranchRelation === 'samhap') good.push('두 띠가 한 팀처럼 어울리는 사이예요.');
    if (pair.yearBranchRelation === 'same') good.push('두 사람의 띠가 같아요.');
    if (pair.yearBranchRelation === 'chung') adjust.push('두 띠가 서로 부딪히는 편이에요.');
    if (!good.length) good.push('서로 다른 생각 덕분에 새 방법을 찾을 수 있어요.');
    adjust.push(adjust.length ? '의견이 다르면 원하는 걸 번갈아 말해 봐요.' : '서로 편한 속도가 어떤지 가끔 물어봐요.');
    if (pair.dayBranchRelation === 'chung' || pair.yearBranchRelation === 'chung') {
      activity = '차례를 번갈아 정하는 보드게임을 해 봐요.';
    } else if (pair.fillsSelf.length || pair.fillsPartner.length) {
      activity = '그림과 글을 나눠 맡아 한 장의 엽서를 만들어 봐요.';
    } else {
      activity = '산책하며 같은 곳에서 각자 마음에 든 걸 찾아봐요.';
    }
    return [extraGroup('잘 맞는 점', good), extraGroup('서로 맞춰 갈 점', adjust), extraGroup('함께 하면 좋은 활동', [activity])];
  }

  // 쉬운 이름(끝말은 모두 '기운'·'힘' → 조사 '이'). 괄호 안에만 옛 용어를 적는다.
  var GOD_EASY = {
    wealth: { 편재: '새 돈 기운', 정재: '꾸준한 돈 기운', 편관: '도전 힘', 정관: '맡은 일 힘', 편인: '혼자 배움 힘', 정인: '도움 배움 힘' },
    male: { 편재: '새 설렘 기운', 정재: '잔잔한 기운' },
    female: { 편관: '끌리는 기운', 정관: '든든한 곁 기운' }
  };
  function godText(god, labels) {
    return (labels[god] || GOD_EASY.wealth[god]) + '(' + god + ')';
  }
  function godList(gods, labels) { return gods.map(function (g) { return godText(g, labels); }).join('·'); }
  var EXTRA_GOD_NAMES = [['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
  var EXTRA_TIPS = {
    wealth: ['써야 할 것과 남겨 둘 것을 한 줄씩 적어 봐요.', '필요한 물건과 갖고 싶은 물건을 나눠 적어 봐요.'],
    love: ['좋아하는 마음은 서로 편할 때 천천히 전해 봐요.', '먼저 상대가 좋아하는 이야기를 물어봐요.'],
    career: ['맡은 일을 작게 나눠서 하나씩 해 봐요.', '익숙한 일부터 맡아 보고 어려운 건 물어봐요.']
  };

  function natalSentences(data, names, labels) {
    var count = data.natal.length;
    return ['살펴볼 기운 하나는 ' + godText(names[0], labels) + '이에요.', '다른 하나는 ' + godText(names[1], labels) + '이에요.',
      count ? '태어난 모습에서 모두 ' + count + '개 찾았어요.' : '태어난 모습에서는 보이지 않아요.']
      .concat(data.natal.map(function (hit) {
        return EXTRA_PILLARS[hit.pillar] + (hit.part === 'stem' ? ' 윗부분에 ' : ' 아랫부분에 ') + godText(hit.god, labels) + '이 보여요.';
      }));
  }

  function decadeSentences(data, labels) {
    if (!data.decades.length) return ['10년 흐름 표에는 이 기운이 안 보여요.'];
    return data.decades.map(function (it) {
      var when = it.fromAge === null ? it.order + '번째' : it.fromAge + '~' + it.toAge + '세';
      return when + ' 흐름에 ' + godList(it.gods, labels) + '이 보여요.';
    });
  }

  function annualSentence(data, labels) {
    if (!data.annual) return '그해 기운은 확인하기 어려워요.';
    return data.annual.year + '년에는 ' +
      (data.annual.gods.length ? godList(data.annual.gods, labels) + '이 보여요.' : '이 기운이 보이지 않아요.');
  }

  function explainExtraFortune(topic, data, sex) {
    var main = topic === 'wealth' || (topic === 'love' && sex === 'male') ? 0 : 1;
    var labels = topic === 'love' ? GOD_EASY[sex === 'male' ? 'male' : 'female'] : GOD_EASY.wealth;
    var groups = [
      extraGroup('태어날 때 모습(원국)', natalSentences(data, EXTRA_GOD_NAMES[main], labels)),
      extraGroup('10년마다 바뀌는 흐름(대운)', decadeSentences(data, labels)),
      extraGroup('한 해의 흐름(세운)', [annualSentence(data, labels)])
    ];
    if (topic === 'love') {
      var blossoms = data.peachBlossoms.map(function (it) {
        var i = D.BRANCHES.indexOf(it.branch);
        return EXTRA_PILLARS[it.pillar] + ' 아랫부분에 ' + D.BRANCHES_KO[i] + '(' + it.branch + ')가 있어요.';
      });
      if (!blossoms.length) blossoms.push('눈에 띄는 표시는 보이지 않아요.');
      groups.push(extraGroup('눈에 띄는 매력 표시(도화)', blossoms));
    }
    if (data.support) {
      groups.push(extraGroup('배우고 도움받는 힘(인성)', natalSentences(data.support, EXTRA_GOD_NAMES[2], labels)
        .concat(decadeSentences(data.support, labels), annualSentence(data.support, labels))));
    }
    groups.push(extraGroup('', [EXTRA_TIPS[topic][data.natal.length ? 0 : 1]]));
    return groups;
  }

  App.interpret = Object.freeze({
    interpret: interpret, explain: explain, fortune: fortune, TERM_EASY: TERM_EASY, EL_SHORT: EL_SHORT, DISCLAIMER: EASY_DISCLAIMER,
    EXTRA_TITLES: EXTRA_TITLES, EXTRA_NOTE: EXTRA_NOTE, PARTNER_NEEDED: PARTNER_NEEDED,
    explainCompatibility: explainCompatibility, explainExtraFortune: explainExtraFortune,
    EASY_STEM: EASY_STEM, EASY_EL: EASY_EL, EASY_GOD: EASY_GOD,
    getDayStrength: getDayStrength, getBirthSeason: getBirthSeason, getElementExtremes: getElementExtremes, rankTenGods: rankTenGods,
    DAY_STEM: DAY_STEM, ELEMENT_HIGH: ELEMENT_HIGH, ELEMENT_ZERO: ELEMENT_ZERO, TEN_GOD_SUMMARY: TEN_GOD_SUMMARY
  });
})(globalThis);
