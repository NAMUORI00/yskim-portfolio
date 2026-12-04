// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import PrintPortfolio from "./PrintPortfolio";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("print portfolio regression", () => {
  // 일반 판의 열 쪽은 블라인드 판을 더하기 전과 글자 하나까지 같아야 합니다.
  it("keeps the normal edition pages exactly as before", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    act(() => root.render(<PrintPortfolio />));
    const pages = container.querySelector(".pp-pages")!.innerHTML.replace(/ data-loc="[^"]*"/g, "");
    expect(pages).toMatchSnapshot();
    act(() => root.unmount());
    container.remove();
  });
});
