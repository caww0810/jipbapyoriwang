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
    fridge: '냉장고를 말로 설명하면서 동영상으로 찍으면, 재료와 소비기한을 찾아 줍니다.',
    inventory: '저장한 재료를 소비기한이 가까운 순서로 보여 줍니다.',
    cook: '소비기한이 임박한 재료를 먼저 쓰는 요리를 종류별로 추천합니다.'
  },
  kitchen: {
    intro: '여기 적은 내용은 요리 추천과 레시피에 계속 쓰입니다.',
    tools: '조리 도구',
    measures: '계량 도구',
    pantry: '늘 있는 양념·기본 재료',
    avoid: '안 먹는 재료',
    servings: '기본 인분',
    servingsUnit: '인분',
    rules: '레시피 규칙 메모',
    rulesHint: '레시피를 쓸 때 늘 지켜 줬으면 하는 것을 적어 주세요.',
    addPlaceholder: '추가할 항목',
    add: '추가',
    remove: '{item} 빼기',
    saved: '저장했어요',
    reset: '처음 기본값으로 되돌리기',
    resetConfirm: '내 주방 설정을 처음 기본값으로 되돌릴까요?'
  },
  settings: {
    language: '언어',
    languageHint: '화면 글자와 AI 답변이 이 언어로 나옵니다. 지금은 한국어만 있어요.',
    engine: 'AI 엔진',
    engineGemini: 'Gemini (기본, 무료 등급)',
    engineClaude: 'Claude (다음 단계에서 연결)',
    geminiKey: 'Gemini API 키',
    geminiKeyHint: 'Google AI Studio에서 받은 키를 붙여 넣으세요. 키는 이 기기 안에만 저장되고 어디에도 올라가지 않습니다.',
    keyPlaceholder: '여기에 키 붙여 넣기',
    show: '보기',
    hide: '숨기기',
    save: '저장',
    clearKey: '키 지우기',
    keySaved: '키를 이 기기에 저장했어요',
    keyCleared: '키를 지웠어요',
    test: '연결 테스트',
    testing: '확인하는 중…',
    testOk: '연결됐어요. 쓸 수 있는 모델 {count}개를 찾았어요.',
    testNoKey: '먼저 키를 넣고 저장해 주세요.',
    testBadKey: '키가 맞지 않아요. AI Studio에서 키를 다시 복사해 주세요.',
    testFail: '연결하지 못했어요: {message}',
    testOffline: '인터넷 연결을 확인해 주세요.',
    model: '사용할 모델',
    modelHint: '연결 테스트를 하면 목록이 채워집니다. 처음엔 자동으로 고른 것을 그대로 쓰면 됩니다.',
    modelNone: '(연결 테스트 후 선택)',
    privacy: '알아 두기',
    privacyText: 'Gemini 무료 등급에서는 보낸 사진·영상·글이 Google 제품 개선에 쓰일 수 있습니다. 이 점에 동의하고 쓰기로 했습니다 (D4).',
    storage: '저장 공간',
    storageText: '홈 화면에 추가한 집밥요리왕과 Safari에서 연 집밥요리왕은 저장 공간이 따로입니다. 키와 설정은 홈 화면 아이콘으로 연 앱에서 넣어 주세요.',
    about: '앱 정보'
  },
  common: {
    on: '켜짐',
    off: '꺼짐'
  }
};
