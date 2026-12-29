/* 그림 안의 글 */
import type { Shot } from "../Album";
import type { Locale } from "../content";

/** 처리 흐름의 한 칸. made 는 설계하고 구현한 단계입니다. */
interface Step {
  icon: string;
  title: string;
  text: string;
  made?: boolean;
}
const steps = (...items: Step[]) => items;
const shots = (...items: Shot[]) => items;

const ko = {
  legend: "초록색은 설계하고 구현한 단계",
  vlm: {
    flow: steps(
      { icon: "camera", title: "CCTV 화면 여러 개", text: "같은 장면을 다른 위치에서 촬영" },
      { icon: "select", title: "화면 선택", text: "질문 대상이 보일 화면 고르기", made: true },
      { icon: "model", title: "답변 가능 여부 판단", text: "LoRA로 학습한 Qwen3-VL-8B", made: true },
      { icon: "guard", title: "출력 결정", text: "확신도를 기준과 비교", made: true },
      { icon: "answer", title: "답변 또는 보류", text: "보류 사유 기록" }
    ),
    question: "질문: 이 사람이 차 문을 열었나",
    seen: { answer: "문을 열었습니다", reason: "손과 차 문이 보임", scene: "CCTV 화면 1, 손과 열린 차 문이 보임" },
    hidden: { answer: "답변 보류", reason: "기둥에 가려 보이지 않음", scene: "CCTV 화면 2, 차 문이 기둥에 가려짐" },
  },
  farm: {
    shots: shots(
      { file: "farm-3d-ko", title: "온실 현황", text: "3D 모형에 경보 구역 표시" },
      { file: "farm-chat-ko", title: "AI 상담", text: "근거 문서 번호가 달린 답변과 점검 순서" },
      { file: "farm-equip-ko", title: "설비 제어", text: "센서 이상이 의심되는 구역은 조작 보류" },
      { file: "farm-env-ko", title: "센서 기록", text: "구역별 측정값과 재배 기준 비교" },
      { file: "farm-lib-ko", title: "자료실", text: "답변에 쓰는 재배 문서와 인용 횟수" }
    ),
    inputs: [
      { icon: "docs", title: "재배 문서" },
      { icon: "camera", title: "카메라" },
      { icon: "sensor", title: "센서" },
    ],
    modules: [
      { title: "문서 검색 RAG", text: "KCI 학술지 게재", slug: "smartfarm-rag" },
      { title: "영상 질의응답 VLM", text: "IEEE Access(SCIE) 게재", slug: "mv-evirag" },
      { title: "답변 부분 수정", text: "추계학술대회 발표", slug: "llm-selective-revision" },
    ],
    tail: steps(
      { icon: "bot", title: "답변과 제어 명령", text: "출처 표시", made: true },
      { icon: "person", title: "운영자 승인", text: "승인 뒤 센서 값 다시 확인" },
      { icon: "device", title: "MCP 서버", text: "설비 제어와 결과 기록", made: true }
    ),
    label: "문서, 카메라, 센서에서 답변과 제어 명령을 만들고 운영자가 승인하면 설비를 제어",
  },
  rag: {
    flow: steps(
      { icon: "question", title: "질문", text: "값, 원인, 요약" },
      { icon: "tune", title: "유형 판별", text: "규칙으로 나누고 LLM 호출 없음", made: true },
      { icon: "search", title: "세 검색 결합", text: "저장한 비중으로 순위 합치기", made: true },
      { icon: "guard", title: "설정과 근거 검사", text: "문제가 있으면 기본 검색으로 전환", made: true },
      { icon: "answer", title: "답변과 출처", text: "찾은 문서로 LLM이 작성" }
    ),
    channels: ["벡터 검색", "키워드 검색", "그래프 검색"],
    rows: [
      { type: "수치를 묻는 질문", question: "펄라이트 고설베드 EC와 pH 수치를 알려줘", weights: [62, 38, 0] },
      { type: "원인을 묻는 질문", question: "근권 온도가 상승한 원인은 무엇이고 산소 공급과 어떤 관계가 있는가", weights: [55, 25, 20] },
      { type: "그 밖의 질문", question: "고추냉이 재배 자료를 요약해줘", weights: [100, 0, 0] },
    ],
    caption: "질문 유형별 검색 비중, 공개 코드의 예시 설정",
  },
  revision: {
    flow: steps(
      { icon: "bot", title: "처음 답변", text: "센서 값을 읽고 LLM이 작성" },
      { icon: "link", title: "문장과 센서 값 연결", text: "문장마다 참조하는 값 지정", made: true },
      { icon: "refresh", title: "상태 다시 읽기", text: "작성 직후와 실행 직전", made: true },
      { icon: "edit", title: "바뀐 문장만 다시 쓰기", text: "나머지 문장은 유지", made: true },
      { icon: "device", title: "장치 실행", text: "조건이 맞을 때만" }
    ),
    sensor: "뿌리 온도",
    before: "처음 답변",
    after: "값이 바뀐 뒤",
    rows: [
      { before: "뿌리 온도는 18.81°C입니다", after: "뿌리 온도는 17.81°C입니다", changed: true },
      { before: "고온 경보가 켜져 있습니다", after: "그대로 유지", changed: false },
      { before: "냉각기가 꺼져 있습니다", after: "그대로 유지", changed: false },
      { before: "센서 값은 10초 전에 수신했습니다", after: "그대로 유지", changed: false },
    ],
    action: { before: "제어 명령: 냉각기 켜기", after: "취소, 실행 조건 18°C 초과에 맞지 않음" },
    rewritten: "다시 씀",
  },
  ondevice: {
    shots: shots(
      { file: "app-question", title: "질문 입력", text: "인터넷 없이 실행" },
      { file: "app-writing", title: "답변 생성", text: "기기 안의 Gemma 4 E2B가 작성" },
      { file: "app-answer", title: "답변과 근거", text: "참고한 의료 문답을 답변 아래에 표시" }
    ),
    flow: steps(
      { icon: "question", title: "의료 질문 입력", text: "인터넷 권한이 없는 앱" },
      { icon: "search", title: "의료 문답 검색", text: "기기에 저장한 자료, 평균 4.5ms", made: true },
      { icon: "model", title: "Gemma 4 E2B", text: "LiteRT-LM으로 기기 안에서 실행", made: true },
      { icon: "answer", title: "답변과 근거", text: "참고한 문답을 함께 표시", made: true }
    ),
    device: "스마트폰",
    server: "외부 서버",
    blocked: "인터넷 권한 없음",
    label: "스마트폰 안에서 의료 문답 검색, 답변 생성, 근거 표시가 이어지고 외부 서버로는 보내지 않음",
  },
  gpu: {
    shots: shots(
      { file: "gpu-home-ko", title: "서버 현황", text: "GPU 8장의 사용률과 연구실별 배정" },
      { file: "gpu-lab-ko", title: "연구실 관리", text: "계정, 컨테이너, GPU 구성과 자원 사용량" },
      { file: "gpu-records-ko", title: "사용 기록", text: "연구실과 계정별 GPU 사용 시간" },
      { file: "gpu-cleanup-ko", title: "디스크 정리", text: "용량을 차지하는 항목과 정리 가능한 용량" },
      { file: "gpu-manual-ko", title: "이용 안내서", text: "계정별 접속 방법을 PDF로 자동 생성" }
    ),
    flow: steps(
      { icon: "web", title: "웹 화면", text: "관리자 권한 없는 계정으로 실행", made: true },
      { icon: "guard", title: "권한 작업 프로세스", text: "연구실과 GPU 허용 목록 검사", made: true },
      { icon: "container", title: "연구실별 컨테이너", text: "계정과 폴더 분리, 자원 한도 적용", made: true },
      { icon: "gpu", title: "GPU 8장", text: "연구실별 배정" }
    ),
    label: "웹 화면의 요청을 별도 프로세스가 검사한 뒤 연구실별 컨테이너와 GPU에 적용",
  },
};

const en: typeof ko = {
  legend: "Green marks the steps I designed and built",
  vlm: {
    flow: steps(
      { icon: "camera", title: "Several CCTV views", text: "One scene from different positions" },
      { icon: "select", title: "View selection", text: "Picks the view likely to show the target", made: true },
      { icon: "model", title: "Answerability check", text: "Qwen3-VL-8B trained with LoRA", made: true },
      { icon: "guard", title: "Output decision", text: "Compares confidence with the threshold", made: true },
      { icon: "answer", title: "Answer or hold", text: "Logs why an answer was held" }
    ),
    question: "Question: did this person open the car door",
    seen: { answer: "The door was opened", reason: "Hand and door are visible", scene: "CCTV view 1, hand and open car door visible" },
    hidden: { answer: "Answer withheld", reason: "Hidden behind a pillar", scene: "CCTV view 2, car door hidden by a pillar" },
  },
  farm: {
    shots: shots(
      { file: "farm-3d-en", title: "Greenhouse", text: "Alarm zone shown on a 3D model" },
      { file: "farm-chat-en", title: "AI assistant", text: "Answers with source numbers and a checklist" },
      { file: "farm-equip-en", title: "Equipment", text: "Control on hold where a sensor looks faulty" },
      { file: "farm-env-en", title: "Sensor history", text: "Readings by zone against the growing range" },
      { file: "farm-lib-en", title: "Library", text: "Growing guides used for answers and how often" }
    ),
    inputs: [
      { icon: "docs", title: "Growing guides" },
      { icon: "camera", title: "Cameras" },
      { icon: "sensor", title: "Sensors" },
    ],
    modules: [
      { title: "Document search RAG", text: "KCI journal paper", slug: "smartfarm-rag" },
      { title: "Video QA model", text: "IEEE Access (SCIE) paper", slug: "mv-evirag" },
      { title: "Partial answer update", text: "Conference paper", slug: "llm-selective-revision" },
    ],
    tail: steps(
      { icon: "bot", title: "Answer and command", text: "Sources shown", made: true },
      { icon: "person", title: "Operator approval", text: "Sensors read again after approval" },
      { icon: "device", title: "MCP server", text: "Device control and result log", made: true }
    ),
    label: "Guides, cameras and sensors lead to an answer and a control command, and devices run only after operator approval",
  },
  rag: {
    flow: steps(
      { icon: "question", title: "Question", text: "Value, cause or summary" },
      { icon: "tune", title: "Question type", text: "Set by rules without calling an LLM", made: true },
      { icon: "search", title: "Three searches merged", text: "Ranks combined with stored weights", made: true },
      { icon: "guard", title: "Setting and source checks", text: "Falls back to the basic search", made: true },
      { icon: "answer", title: "Answer with sources", text: "Written by the LLM from the documents" }
    ),
    channels: ["Vector", "Keyword", "Graph"],
    rows: [
      { type: "Asking for a value", question: "Tell me the EC and pH values for perlite raised beds", weights: [62, 38, 0] },
      { type: "Asking for a cause", question: "What raised the root zone temperature and how is it related to oxygen supply", weights: [55, 25, 20] },
      { type: "Other questions", question: "Summarize the wasabi growing guides", weights: [100, 0, 0] },
    ],
    caption: "Search weights by question type, example settings in the public code",
  },
  revision: {
    flow: steps(
      { icon: "bot", title: "First answer", text: "The LLM reads the sensors and writes" },
      { icon: "link", title: "Sentences linked to sensors", text: "Each sentence knows its values", made: true },
      { icon: "refresh", title: "State read again", text: "After writing and before acting", made: true },
      { icon: "edit", title: "Changed sentences rewritten", text: "The rest stay as they are", made: true },
      { icon: "device", title: "Device action", text: "Only when the condition holds" }
    ),
    sensor: "Root temperature",
    before: "First answer",
    after: "After the change",
    rows: [
      { before: "The root temperature is 18.81°C", after: "The root temperature is 17.81°C", changed: true },
      { before: "The high temperature alarm is on", after: "Kept as is", changed: false },
      { before: "The cooler is off", after: "Kept as is", changed: false },
      { before: "The reading arrived 10 seconds ago", after: "Kept as is", changed: false },
    ],
    action: { before: "Command: turn on the cooler", after: "Cancelled, the condition above 18°C no longer holds" },
    rewritten: "Rewritten",
  },
  ondevice: {
    shots: shots(
      { file: "app-question", title: "Question", text: "Runs without the internet" },
      { file: "app-writing", title: "Writing", text: "Gemma 4 E2B writes on the device" },
      { file: "app-answer", title: "Answer and sources", text: "The medical Q&A used is shown below the answer" }
    ),
    flow: steps(
      { icon: "question", title: "Medical question", text: "App without internet permission" },
      { icon: "search", title: "Medical Q&A search", text: "Data stored on the device, 4.5 ms on average", made: true },
      { icon: "model", title: "Gemma 4 E2B", text: "Runs on the device with LiteRT-LM", made: true },
      { icon: "answer", title: "Answer and sources", text: "Shows the Q&A it relied on", made: true }
    ),
    device: "Smartphone",
    server: "External server",
    blocked: "No internet permission",
    label: "Search, answer generation and source display all run inside the phone and nothing is sent to an external server",
  },
  gpu: {
    shots: shots(
      { file: "gpu-home-en", title: "Server status", text: "Use of 8 GPUs and the lab each belongs to" },
      { file: "gpu-lab-en", title: "Lab page", text: "Accounts, container, GPUs and resource use" },
      { file: "gpu-records-en", title: "Usage history", text: "GPU hours by lab and account" },
      { file: "gpu-cleanup-en", title: "Disk cleanup", text: "What takes up space and what can be cleared" },
      { file: "gpu-manual-en", title: "Access guide", text: "PDF with sign-in steps for each account" }
    ),
    flow: steps(
      { icon: "web", title: "Web app", text: "Runs without admin rights", made: true },
      { icon: "guard", title: "Privileged process", text: "Checks the lab and GPU allow lists", made: true },
      { icon: "container", title: "Containers per lab", text: "Separate accounts, folders and limits", made: true },
      { icon: "gpu", title: "Eight GPUs", text: "Assigned per lab" }
    ),
    label: "A separate process checks each request from the web app before applying it to lab containers and GPUs",
  },
};

export type FigureCopy = typeof ko;
export const FIGURE_COPY: Record<Locale, FigureCopy> = { ko, en };
