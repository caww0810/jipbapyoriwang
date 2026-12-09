// 한국어 화면 문구. 화면에 보이는 글자는 모두 여기에 둔다 (D10).
// 새 언어를 넣을 때는 이 파일을 복사해 en.js, ja.js처럼 만들고 오른쪽 문구만 바꾼다.
export default {
  meta: {
    name: '한국어',
    aiLanguage: 'Korean' // AI에게 "이 언어로 답해라"라고 알려 줄 때 쓰는 이름
  },
  app: {
    name: '집밥요리왕',
    version: '버전 {version}'
  },
  tabs: {
    fridge: '냉장고',
    inventory: '재고',
    cook: '요리',
    kitchen: '내 주방',
    settings: '설정'
  },
  placeholder: {
    soon: '다음 단계에서 만들어요',
    fridge: '냉장고를 영상으로 찍으며 말로 설명하거나, 장 본 영수증·사진·글로 재료를 넣습니다.',
    inventory: '가진 재료와 반찬을 소비기한이 가까운 순서로 보여 줍니다.',
    cook: '소비기한이 임박한 재료를 먼저 쓰는 요리를 종류별로 추천합니다.'
  },
  fridge: {
    captureTitle: '재료 넣기',
    captureHint: '냉장고·냉동실을 칸마다 천천히 비추면서 "두부 한 모, 12일까지"처럼 이름과 양, 소비기한을 말해 주세요. 장 본 영수증이나 받아온 반찬은 사진이나 글로 넣어도 됩니다.',
    tips: '잘 알아보게 하는 법: ① 한 칸에 5초 이상 천천히 ② 냉동실 봉지는 꼭 말로 이름을 ③ 한 번에 한 칸(냉장실, 냉동실 따로) ④ 30~60초.',
    working: 'AI가 재료를 찾고 있어요…',
    workingVideo: 'AI가 영상을 보고 듣는 중이에요. 30초~1분쯤 걸려요.',
    reviewIntro: '찾은 재료 {count}개예요. 틀린 것은 고치고, 아닌 것은 체크를 푸세요. 소비기한이 "추정"인 것은 날짜를 한 번 봐 주세요.',
    reviewNone: '재료를 찾지 못했어요. 빠진 것을 직접 더하거나 다시 찍어 주세요.',
    include: '넣기',
    name: '이름',
    quantity: '양',
    storage: '보관',
    expiry: '소비기한',
    dish: '반찬',
    received: '받은 것 {giver}',
    bought: '산 것',
    unsure: '확실하지 않음',
    addMissing: '+ 빠진 것 더하기',
    save: '체크한 것 재고에 저장',
    cancel: '저장하지 않고 돌아가기',
    back: '돌아가기',
    saved: '{count}개를 재고에 저장했어요'
  },
  storage: {
    all: '전체',
    fridge: '냉장',
    freezer: '냉동',
    room: '실온'
  },
  expirySource: {
    said: '말함',
    label: '라벨',
    estimated: '추정',
    manual: '직접'
  },
  inventory: {
    empty: '아직 재고가 없어요. 냉장고 탭에서 재료를 넣어 주세요.',
    goAdd: '재료 넣으러 가기',
    noDate: '기한 없음',
    past: '{n}일 지남',
    today: '오늘까지',
    dday: 'D-{n}',
    used: '다 씀',
    removed: '{name} 뺐어요'
  },
  capture: {
    video: '영상 찍기',
    videoSub: '비추면서 말로 설명',
    photo: '사진',
    photoSub: '여러 장 가능',
    text: '글로 적기',
    textSub: '받아쓰기 가능',
    textPlaceholder: '예: 프라이팬 28cm, 뒤집개, 계량컵 있어요. 게는 안 먹어요.',
    send: 'AI에게 보내기'
  },
  ai: {
    noKey: '먼저 설정에서 Gemini 키를 넣어 주세요.',
    badKey: 'Gemini 키가 맞지 않아요. 설정에서 다시 넣어 주세요.',
    offline: '인터넷 연결을 확인해 주세요.',
    tooBig: '영상이 너무 커서 보내지 못했어요. 30~60초 정도로 짧게 다시 찍어 주세요.',
    fail: 'AI가 답하지 못했어요. 잠시 뒤 다시 해 주세요. ({message})',
    busy: 'Google AI가 지금 붐벼요 (사용자가 몰리는 시간). 몇 번 다시 해 봤지만 안 됐어요. 5~10분 뒤 다시 해 주세요.',
    quota: '오늘(또는 1분 동안) 쓸 수 있는 무료 사용량을 다 썼어요. 잠시 뒤나 내일 다시 해 주세요.',
    retrying: 'Google AI가 붐벼서 다시 시도하는 중이에요… 조금만 기다려 주세요.',
    goSettings: '설정으로 가기'
  },
  kitchen: {
    captureTitle: '내 주방 한 번에 등록',
    captureHint: '냄비, 솥, 프라이팬, 뒤집개, 저울, 양념을 차례로 비추면서 "스타우브 20cm", "굴소스" 하고 이름을 말해 주세요. 안 먹는 재료도 말로 알려 주세요. 30~60초면 충분합니다.',
    intro: '등록된 내용은 요리 추천과 레시피에 계속 쓰입니다. 잘못 들어간 것은 × 로 빼세요.',
    tools: '조리 도구',
    measures: '계량 도구',
    pantry: '늘 있는 양념·기본 재료',
    avoid: '안 먹는 재료',
    empty: '아직 없어요',
    servings: '기본 인분',
    servingsUnit: '인분',
    rules: '레시피 규칙 메모',
    rulesHint: '레시피를 쓸 때 늘 지켜 줬으면 하는 것을 적어 주세요.',
    remove: '{item} 빼기',
    removed: '뺐어요',
    saved: '저장했어요',
    reset: '처음 기본값으로 되돌리기',
    resetConfirm: '내 주방 설정을 처음 기본값으로 되돌릴까요?',
    working: 'AI가 살펴보고 있어요…',
    workingVideo: 'AI가 영상을 보고 듣는 중이에요. 30초~1분쯤 걸려요.',
    reviewIntro: '새로 찾은 {count}개예요. 맞지 않는 것은 체크를 풀고 추가하세요.',
    reviewNone: '새로 추가할 것을 찾지 못했어요. 이미 등록돼 있거나 잘 안 보였을 수 있어요.',
    unsure: '확실하지 않은 것 (추가하지 않음)',
    addSelected: '체크한 것 추가하기',
    added: '{count}개 추가했어요',
    back: '돌아가기',
    foodsTitle: '냉장고 재료로 보이는 것',
    foodsHint: '내 주방에는 도구와 양념만 들어갑니다. 냉장고·냉동실 재료는 냉장고 탭에서 넣어 주세요.',
    goFridge: '냉장고 탭으로 가기'
  },
  settings: {
    language: '언어',
    languageHint: '화면 글자와 AI 답변이 이 언어로 나옵니다. 지금은 한국어만 있어요.',
    engine: 'AI',
    engineHint: '영상·사진을 보고 재료와 도구를 알아보고, 요리를 추천하는 AI입니다.',
    engineGemini: 'Gemini (Google)',
    engineClaude: 'Claude (준비 중)',
    geminiKey: 'Gemini 키',
    geminiKeyHint: 'Google AI Studio에서 받은 키를 붙여 넣고 "저장하고 확인"을 누르세요. 키는 이 아이폰 안에만 저장됩니다.',
    keyPlaceholder: '여기에 키 붙여 넣기',
    show: '보기',
    hide: '숨기기',
    saveAndCheck: '저장하고 확인',
    checking: '확인하는 중…',
    keyReady: '✓ 키가 정상이에요. AI를 쓸 수 있어요.',
    keyEmpty: '키를 먼저 붙여 넣어 주세요.',
    keyBad: '키가 맞지 않아요. AI Studio에서 키를 다시 복사해 주세요.',
    offline: '인터넷 연결을 확인해 주세요.',
    checkFail: '확인하지 못했어요: {message}',
    keySaved: '키를 저장했어요',
    keyCleared: '키를 지웠어요',
    clearKey: '이 기기에서 키 지우기',
    privacy: '알아 두기',
    privacyText: 'Gemini로 보낸 사진·영상·글은 Google이 서비스를 좋게 만드는 데 쓸 수 있어요. 돈을 내지 않고 쓰는 대신 생기는 조건이고, 동의하고 쓰기로 했습니다.',
    storageText: '홈 화면 아이콘으로 연 집밥요리왕과 Safari에서 연 집밥요리왕은 저장 공간이 따로예요. 키와 설정은 홈 화면 아이콘으로 연 앱에서 넣어 주세요.',
    advanced: '고급 (몰라도 됩니다)',
    modelHint: 'AI 버전은 키를 확인할 때 앱이 가장 알맞은 것을 자동으로 고릅니다. 바꿀 필요는 없어요.',
    modelAuto: '자동 (키 확인 후 정해짐)'
  },
  common: {
    on: '켜짐',
    off: '꺼짐'
  }
};
