/* 화면 캡처 묶음. 컴퓨터 화면은 한 장씩 넘기고, 스마트폰 화면은 나란히 둡니다. 그림을 누르면 크게 엽니다. */
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "./content";
import { COPY, type Copy } from "./copy";

export interface Shot {
  /** /images 의 파일 이름에서 크기를 뺀 앞부분 */
  file: string;
  title: string;
  text: string;
}

interface Size {
  /** 준비해 둔 두 가지 폭 */
  widths: [number, number];
  ratio: [number, number];
}

const SCREEN: Size = { widths: [1200, 2160], ratio: [2160, 1350] };
const PHONE: Size = { widths: [540, 1080], ratio: [1080, 2345] };

interface ShotImageProps {
  shot: Shot;
  phone?: boolean;
  eager?: boolean;
  sizes?: string;
}

export function ShotImage({ shot, phone, eager, sizes = "(max-width: 860px) 100vw, 600px" }: ShotImageProps) {
  const { widths, ratio } = phone ? PHONE : SCREEN;
  const src = (width: number) => `/images/${shot.file}-${width}.webp`;
  return (
    <img
      className={phone ? "shot is-phone" : "shot"}
      src={src(widths[0])}
      srcSet={widths.map(width => `${src(width)} ${width}w`).join(", ")}
      sizes={sizes}
      width={ratio[0]}
      height={ratio[1]}
      alt={shot.title}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

function Steps({ at, count, t, onMove }: { at: number; count: number; t: Copy; onMove: (to: number) => void }) {
  return (
    <span className="album-steps">
      <button type="button" aria-label={t.previousShot} disabled={at === 0} onClick={() => onMove(at - 1)}>
        <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <span>
        {at + 1} / {count}
      </span>
      <button type="button" aria-label={t.nextShot} disabled={at === count - 1} onClick={() => onMove(at + 1)}>
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </span>
  );
}

/** 크게 보기. 화살표 글쇠로 넘기고 Esc 나 바깥쪽을 누르면 닫힙니다. */
function Viewer({ shots, phone, at, t, onMove, onClose }: { shots: Shot[]; phone?: boolean; at: number; t: Copy; onMove: (to: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const go = (to: number) => shots[to] && onMove(to);
  return (
    <dialog
      ref={dialog}
      className="viewer"
      aria-label={shots[at].title}
      onClose={onClose}
      onClick={event => event.target === dialog.current && dialog.current.close()}
      onKeyDown={event => {
        if (event.key === "ArrowLeft") go(at - 1);
        if (event.key === "ArrowRight") go(at + 1);
      }}
    >
      <p className="viewer-bar">
        <b>{shots[at].title}</b>
        <span className="viewer-text">{shots[at].text}</span>
        <Steps at={at} count={shots.length} t={t} onMove={go} />
        <button type="button" aria-label={t.close} onClick={() => dialog.current?.close()}>
          <X size={17} strokeWidth={2} aria-hidden="true" />
        </button>
      </p>
      <ShotImage key={shots[at].file} shot={shots[at]} phone={phone} eager sizes="100vw" />
    </dialog>
  );
}

interface AlbumProps {
  shots: Shot[];
  locale: Locale;
  eager?: boolean;
}

/** 스마트폰 화면을 나란히 둡니다. */
export function PhoneShots({ shots, locale, eager }: AlbumProps) {
  const t = COPY[locale];
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="phones">
      {shots.map((shot, index) => (
        <figure key={shot.file}>
          <button type="button" className="shot-open" title={t.enlarge} onClick={() => setOpen(index)}>
            <ShotImage shot={shot} phone eager={eager} sizes="(max-width: 860px) 30vw, 180px" />
          </button>
          <figcaption>{shot.title}</figcaption>
        </figure>
      ))}
      {open !== null && <Viewer shots={shots} phone at={open} t={t} onMove={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** 컴퓨터 화면을 한 장씩 넘깁니다. 옆으로 밀거나 단추, 아래의 작은 그림으로 옮깁니다. */
export function Album({ shots, locale, eager }: AlbumProps) {
  const t = COPY[locale];
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const move = (to: number) => {
    const list = track.current;
    list?.scrollTo({ left: to * list.clientWidth });
    setAt(to);
  };
  return (
    <figure className="album">
      <ul
        className="album-track"
        ref={track}
        onScroll={({ currentTarget: list }) => {
          const place = list.scrollLeft / list.clientWidth;
          if (Math.abs(place - Math.round(place)) < 0.02) setAt(Math.round(place));
        }}
      >
        {shots.map((shot, index) => (
          <li key={shot.file}>
            <button type="button" className="shot-open" title={t.enlarge} tabIndex={index === at ? 0 : -1} onClick={() => setOpen(true)}>
              <ShotImage shot={shot} eager={eager && index === 0} />
            </button>
          </li>
        ))}
      </ul>
      <figcaption>
        <span>
          <b>{shots[at].title}</b> {shots[at].text}
        </span>
        <Steps at={at} count={shots.length} t={t} onMove={move} />
      </figcaption>
      <ul className="album-thumbs">
        {shots.map((shot, index) => (
          <li key={shot.file}>
            <button type="button" aria-label={shot.title} aria-current={index === at ? "true" : undefined} onClick={() => move(index)}>
              <ShotImage shot={shot} sizes="120px" />
            </button>
          </li>
        ))}
      </ul>
      {open && <Viewer shots={shots} at={at} t={t} onMove={move} onClose={() => setOpen(false)} />}
    </figure>
  );
}

/** 인쇄본에 두는 화면 묶음 */
export function ShotGrid({ shots, phone }: { shots: Shot[]; phone?: boolean }) {
  return (
    <ul className={phone ? "shot-grid is-phone" : "shot-grid"}>
      {shots.map(shot => (
        <li key={shot.file}>
          <ShotImage shot={shot} phone={phone} eager sizes="1080px" />
          <p>
            <b>{shot.title}</b> {!phone && shot.text}
          </p>
        </li>
      ))}
    </ul>
  );
}
