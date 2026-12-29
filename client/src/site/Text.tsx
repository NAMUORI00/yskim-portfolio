import { Fragment } from "react";

/** 줄 가운데서 끊기면 읽기 어려운 말: 기간(2025.06 ~ 현재), 값의 변화(0.72 → 0.90), 붙임표가 든 이름(Qwen3-VL-8B), 괄호 뒤의 조사((LoRA)를) */
const UNBROKEN = /(\S+ [~→] \S+|[A-Za-z0-9.]+(?:-[A-Za-z0-9.]+)+\S*|\S+\)[가-힣]+)/;

export function Text({ children }: { children: string }) {
  return children.split(UNBROKEN).map((part, index) =>
    index % 2 ? (
      <span className="unbroken" key={index}>
        {part}
      </span>
    ) : (
      part
    )
  );
}

/** 줄을 바꿔도 되는 쉼표에서 나눕니다. '키워드, 벡터, 그래프 검색'처럼 짧은 말이 이어지면 한 덩어리로 둡니다. */
function splitPhrases(text: string): string[] {
  const phrases: string[] = [];
  let short = "";
  for (const part of text.split(", ")) {
    if (part.length <= 5) {
      short += `${part}, `;
    } else {
      phrases.push(`${short}${part},`);
      short = "";
    }
  }
  if (short) phrases.push(short.trimEnd());
  phrases.push(phrases.pop()!.slice(0, -1));
  return phrases;
}

/** 쉼표로 이어 적은 글. 한 줄에 다 들어가지 않으면 쉼표 뒤에서 줄을 바꿉니다. */
export function Phrases({ children }: { children: string }) {
  return splitPhrases(children).map((phrase, index) => (
    <Fragment key={index}>
      {index > 0 && " "}
      <span className="phrase">
        <Text>{phrase}</Text>
      </span>
    </Fragment>
  ));
}
