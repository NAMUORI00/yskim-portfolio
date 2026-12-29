import { useEffect, useState } from "react";

/** 화면 위쪽 3분의 1 지점을 지난 구역 가운데 마지막 것을 돌려줍니다. 옆 메뉴의 현재 위치 표시에 씁니다. */
export function useActiveSection(ids: string[]): string | undefined {
  const [active, setActive] = useState<string>();
  const key = ids.join(" ");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const sections = key.split(" ").flatMap(id => document.getElementById(id) ?? []);
      const line = window.innerHeight / 3;
      const passed = sections.filter(section => section.getBoundingClientRect().top <= line);
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActive((atEnd && window.scrollY > 0 ? sections.at(-1) : (passed.at(-1) ?? sections[0]))?.id);
    };
    const schedule = () => {
      frame ||= window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, [key]);

  return active;
}
