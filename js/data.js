/* data.js — 간지·오행·십신·지장간·절입·도시 기준 경도 (순수 데이터, DOM 없음) */
(function (root) {
  'use strict';
  var App = root.SajuApp || (root.SajuApp = {});

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];

  /* 오행 인덱스: 0 목, 1 화, 2 토, 3 금, 4 수 (생의 순서) */
  var ELEMENTS = ['목', '화', '토', '금', '수'];
  var ELEMENTS_HANJA = ['木', '火', '土', '金', '水'];
  var ELEMENT_KEYS = ['wood', 'fire', 'earth', 'metal', 'water'];
  var STEM_ELEMENT = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];

  /* 지장간: 본기부터 (천간 인덱스) */
  var HIDDEN_STEMS = [
    [9],        // 子 癸
    [5, 9, 7],  // 丑 己癸辛
    [0, 2, 4],  // 寅 甲丙戊
    [1],        // 卯 乙
    [4, 1, 9],  // 辰 戊乙癸
    [2, 4, 6],  // 巳 丙戊庚
    [3, 5],     // 午 丁己
    [5, 3, 1],  // 未 己丁乙
    [6, 8, 4],  // 申 庚壬戊
    [7],        // 酉 辛
    [4, 7, 3],  // 戌 戊辛丁
    [8, 0]      // 亥 壬甲
  ];

  /* 십신: index = 2 × 관계 + (같은 음양 0 / 다른 음양 1) */
  var TEN_GODS = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  var TEN_GOD_KEYWORDS = ['자기 기준', '협력과 경쟁', '꾸준한 표현', '새로운 표현', '유동적인 자원',
    '계획적인 자원 관리', '압박과 과제', '규범과 책임', '탐구와 독자적 관점', '배움과 지원'];

  /* 12절: lunar-javascript getJieQiJulianDays() 인덱스 2,4,…,24 순서 (소한 → 대설) */
  var JIE = [
    { id: 'XIAO_HAN', nameKo: '소한', hanja: '小寒', monthIndex: 11 },
    { id: 'LI_CHUN', nameKo: '입춘', hanja: '立春', monthIndex: 0 },
    { id: 'JING_ZHE', nameKo: '경칩', hanja: '驚蟄', monthIndex: 1 },
    { id: 'QING_MING', nameKo: '청명', hanja: '淸明', monthIndex: 2 },
    { id: 'LI_XIA', nameKo: '입하', hanja: '立夏', monthIndex: 3 },
    { id: 'MANG_ZHONG', nameKo: '망종', hanja: '芒種', monthIndex: 4 },
    { id: 'XIAO_SHU', nameKo: '소서', hanja: '小暑', monthIndex: 5 },
    { id: 'LI_QIU', nameKo: '입추', hanja: '立秋', monthIndex: 6 },
    { id: 'BAI_LU', nameKo: '백로', hanja: '白露', monthIndex: 7 },
    { id: 'HAN_LU', nameKo: '한로', hanja: '寒露', monthIndex: 8 },
    { id: 'LI_DONG', nameKo: '입동', hanja: '立冬', monthIndex: 9 },
    { id: 'DA_XUE', nameKo: '대설', hanja: '大雪', monthIndex: 10 }
  ];

  /* 국내 시·도 기준 도시 대표 경도 (동경, 도) */
  var KR_CITIES = [
    { id: 'seoul', region: '서울', city: '서울', lon: 126.98 },
    { id: 'busan', region: '부산', city: '부산', lon: 129.08 },
    { id: 'daegu', region: '대구', city: '대구', lon: 128.60 },
    { id: 'incheon', region: '인천', city: '인천', lon: 126.71 },
    { id: 'gwangju', region: '광주', city: '광주', lon: 126.85 },
    { id: 'daejeon', region: '대전', city: '대전', lon: 127.38 },
    { id: 'ulsan', region: '울산', city: '울산', lon: 129.31 },
    { id: 'sejong', region: '세종', city: '세종', lon: 127.29 },
    { id: 'gyeonggi', region: '경기', city: '수원', lon: 127.03 },
    { id: 'gangwon', region: '강원', city: '춘천', lon: 127.73 },
    { id: 'chungbuk', region: '충북', city: '청주', lon: 127.49 },
    { id: 'chungnam', region: '충남', city: '홍성', lon: 126.66 },
    { id: 'jeonbuk', region: '전북', city: '전주', lon: 127.15 },
    { id: 'jeonnam', region: '전남', city: '무안', lon: 126.46 },
    { id: 'gyeongbuk', region: '경북', city: '안동', lon: 128.73 },
    { id: 'gyeongnam', region: '경남', city: '창원', lon: 128.68 },
    { id: 'jeju', region: '제주', city: '제주', lon: 126.53 }
  ];

  App.data = Object.freeze({
    STEMS: STEMS, STEMS_KO: STEMS_KO, BRANCHES: BRANCHES, BRANCHES_KO: BRANCHES_KO,
    ELEMENTS: ELEMENTS, ELEMENTS_HANJA: ELEMENTS_HANJA, ELEMENT_KEYS: ELEMENT_KEYS,
    STEM_ELEMENT: STEM_ELEMENT, BRANCH_ELEMENT: BRANCH_ELEMENT, HIDDEN_STEMS: HIDDEN_STEMS,
    TEN_GODS: TEN_GODS, TEN_GOD_KEYWORDS: TEN_GOD_KEYWORDS, JIE: JIE, KR_CITIES: KR_CITIES,
    KR_ZONE: 'Asia/Seoul', MIN_YEAR: 1900, MAX_YEAR: 2049
  });
})(globalThis);
