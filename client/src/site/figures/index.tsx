/*
 * 프로젝트마다 한 장씩 두는 그림. 글은 HTML 로, 장면과 아이콘은 SVG 로 그려 좁은 화면에서도 글자 크기가 줄지 않습니다.
 * 대시보드와 관리 화면은 실제 화면을 캡처한 이미지입니다.
 */
import {
  ArrowDown,
  ArrowRight,
  Bot,
  Boxes,
  Cctv,
  Check,
  CircleCheck,
  CircleSlash,
  CloudOff,
  Container,
  Cpu,
  FileSearch,
  FileText,
  Gauge,
  Globe,
  Link2,
  ListChecks,
  MessageSquareText,
  PencilLine,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Thermometer,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { Link } from "wouter";
import type { Locale } from "../content";
import type { FigureId } from "../schema";
import { CctvScene } from "./CctvScene";
import { FIGURE_COPY } from "./copy";

const ICONS: Record<string, LucideIcon> = {
  docs: FileText,
  camera: Cctv,
  sensor: Thermometer,
  search: FileSearch,
  select: ScanSearch,
  model: Boxes,
  answer: ListChecks,
  question: MessageSquareText,
  tune: SlidersHorizontal,
  link: Link2,
  refresh: RefreshCw,
  edit: PencilLine,
  bot: Bot,
  person: UserCheck,
  device: Gauge,
  web: Globe,
  guard: ShieldCheck,
  container: Container,
  gpu: Cpu,
};

const icon = (name: string) => {
  const Icon = ICONS[name];
  return <Icon size={22} strokeWidth={1.7} aria-hidden="true" />;
};

interface FigureProps {
  locale: Locale;
}

/** 캡처 이미지. 폭에 맞는 파일을 고르게 두 가지 크기를 둡니다. */
export function Screenshot({
  name,
  locale,
  alt,
  ratio,
  eager,
  sizes = "(max-width: 860px) 100vw, 600px",
}: {
  name: string;
  locale: Locale;
  alt: string;
  ratio: [number, number];
  eager?: boolean;
  sizes?: string;
}) {
  const base = `/images/${name}-${locale}`;
  return (
    <img
      className="shot"
      src={`${base}-1200.webp`}
      srcSet={`${base}-1200.webp 1200w, ${base}-2160.webp 2160w`}
      sizes={sizes}
      width={ratio[0]}
      height={ratio[1]}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

function VlmFigure({ locale }: FigureProps) {
  const t = FIGURE_COPY[locale].vlm;
  return (
    <div className="fig fig-vlm">
      <p className="fig-question">
        <MessageSquareText size={18} strokeWidth={1.8} aria-hidden="true" />
        {t.question}
      </p>
      <div className="fig-pair">
        <div>
          <CctvScene label={t.seen.scene} />
          <p className="fig-verdict is-good">
            <CircleCheck size={20} strokeWidth={2} aria-hidden="true" />
            <strong>{t.seen.answer}</strong>
            <span>{t.seen.reason}</span>
          </p>
        </div>
        <div>
          <CctvScene hidden label={t.hidden.scene} />
          <p className="fig-verdict is-hold">
            <CircleSlash size={20} strokeWidth={2} aria-hidden="true" />
            <strong>{t.hidden.answer}</strong>
            <span>{t.hidden.reason}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function RagFigure({ locale }: FigureProps) {
  const t = FIGURE_COPY[locale].rag;
  return (
    <figure className="fig fig-rag">
      <p className="chart-legend">
        {t.channels.map((channel, index) => (
          <span key={channel}>
            <i className={`ch-${index}`} aria-hidden="true" />
            {channel}
          </span>
        ))}
      </p>
      {t.rows.map(row => (
        <div className="rag-row" key={row.type}>
          <p>
            <strong>{row.type}</strong>
            <span>{row.question}</span>
          </p>
          <div className="rag-bar">
            {row.weights.map((weight, index) =>
              weight > 0 ? (
                <span key={t.channels[index]} className={`ch-${index}`} style={{ width: `${weight}%` }}>
                  <span className="sr-only">{t.channels[index]} </span>
                  {weight}%
                </span>
              ) : null
            )}
          </div>
        </div>
      ))}
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}

const mark = { size: 15, strokeWidth: 2.2, "aria-hidden": true } as const;

function RevisionFigure({ locale }: FigureProps) {
  const t = FIGURE_COPY[locale].revision;
  return (
    <div className="fig fig-revision">
      <p className="revision-sensor">
        <Thermometer size={20} strokeWidth={1.8} aria-hidden="true" />
        {t.sensor}
        <strong>
          18.81°C
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
          17.81°C
        </strong>
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.before}</th>
            <th scope="col">{t.after}</th>
          </tr>
        </thead>
        <tbody>
          {t.rows.map(row => (
            <tr key={row.before} className={row.changed ? "is-changed" : undefined}>
              <td>{row.before}</td>
              <td>
                <span className="cell">
                  {row.changed ? <RefreshCw {...mark} /> : <Check {...mark} />}
                  {row.after}
                </span>
              </td>
            </tr>
          ))}
          <tr className="is-action">
            <td>{t.action.before}</td>
            <td>
              <span className="cell">
                <CircleSlash {...mark} />
                {t.action.after}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function OndeviceFigure({ locale }: FigureProps) {
  const t = FIGURE_COPY[locale].ondevice;
  return (
    <div className="fig fig-ondevice" role="group" aria-label={t.label}>
      <div className="phone">
        <p className="phone-name">{t.device}</p>
        <p className="phone-question">
          <MessageSquareText size={18} strokeWidth={1.8} aria-hidden="true" />
          {t.question}
        </p>
        {t.steps.map(step => (
          <div key={step.title}>
            <ArrowDown className="phone-arrow" size={16} strokeWidth={2} aria-hidden="true" />
            <p className="phone-step">
              {icon(step.icon)}
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </p>
          </div>
        ))}
      </div>
      <p className="ondevice-cut" aria-hidden="true">
        <i />
        <CircleSlash size={20} strokeWidth={2} />
        <i />
      </p>
      <p className="ondevice-server">
        <CloudOff size={40} strokeWidth={1.4} aria-hidden="true" />
        <strong>{t.server}</strong>
        <span>{t.blocked}</span>
      </p>
    </div>
  );
}

interface ShotProps extends FigureProps {
  eager?: boolean;
  sizes?: string;
}

function FarmFigure(props: ShotProps) {
  return <Screenshot name="farm-3d" alt={FIGURE_COPY[props.locale].farm.alt} ratio={[2160, 1350]} {...props} />;
}

function GpuFigure(props: ShotProps) {
  return <Screenshot name="gpu-home" alt={FIGURE_COPY[props.locale].gpu.alt} ratio={[2160, 1191]} {...props} />;
}

/** 대표 그림 */
export function ProjectFigure({ id, locale, eager, sizes }: { id: FigureId; locale: Locale; eager?: boolean; sizes?: string }) {
  switch (id) {
    case "vlm":
      return <VlmFigure locale={locale} />;
    case "farm":
      return <FarmFigure locale={locale} eager={eager} sizes={sizes} />;
    case "rag":
      return <RagFigure locale={locale} />;
    case "revision":
      return <RevisionFigure locale={locale} />;
    case "ondevice":
      return <OndeviceFigure locale={locale} />;
    case "gpu":
      return <GpuFigure locale={locale} eager={eager} sizes={sizes} />;
  }
}

type FlowStep = (typeof FIGURE_COPY)["ko"]["gpu"]["flow"][number];

function FlowBox({ step }: { step: FlowStep }) {
  return (
    <p className={step.made ? "flow-box is-made" : "flow-box"}>
      {icon(step.icon)}
      <strong>{step.title}</strong>
      <span>{step.text}</span>
    </p>
  );
}

const Arrow = () => <ArrowRight className="flow-arrow" size={18} strokeWidth={2} aria-hidden="true" />;

function StepFlow({ steps }: { steps: FlowStep[] }) {
  return (
    <div className="flow">
      {steps.map((step, index) => (
        <div className="flow-next" key={step.title}>
          {index > 0 && <Arrow />}
          <FlowBox step={step} />
        </div>
      ))}
    </div>
  );
}

/** 문서, 카메라, 센서마다 맡는 모듈이 있고, 모듈의 답을 모아 승인과 실행으로 이어지는 흐름 */
function FarmFlow({ locale, plain }: FigureProps & { plain?: boolean }) {
  const t = FIGURE_COPY[locale].farm;
  return (
    <div className="flow flow-farm" role="group" aria-label={t.label}>
      <ul className="flow-modules">
        {t.modules.map((module, index) => (
          <li key={module.slug}>
            <p className="flow-input">
              {icon(t.inputs[index].icon)}
              <strong>{t.inputs[index].title}</strong>
            </p>
            <Arrow />
            {plain ? (
              <p className="flow-box is-made">
                <strong>{module.title}</strong>
                <span>{module.text}</span>
              </p>
            ) : (
              <Link className="flow-box is-made" href={`/projects/${module.slug}`}>
                <strong>{module.title}</strong>
                <span>{module.text}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
      {t.tail.map(step => (
        <div className="flow-next" key={step.title}>
          <Arrow />
          <FlowBox step={step} />
        </div>
      ))}
    </div>
  );
}

/** 처리 흐름. 스마트폰 앱은 대표 그림이 곧 흐름이라 따로 그리지 않습니다. plain 은 링크 없이 그립니다(인쇄본). */
export function ProjectFlow({ id, locale, plain }: { id: FigureId; locale: Locale; plain?: boolean }) {
  const t = FIGURE_COPY[locale];
  if (id === "ondevice") return null;
  return (
    <figure className="flow-figure">
      {id === "farm" ? <FarmFlow locale={locale} plain={plain} /> : <StepFlow steps={t[id].flow} />}
      <figcaption>
        <i aria-hidden="true" />
        {t.legend}
      </figcaption>
    </figure>
  );
}

/** 상세 페이지에 한 장 더 두는 화면 */
export function ProjectExtra({
  id,
  locale,
  eager,
  sizes = "(max-width: 960px) 100vw, 1060px",
}: {
  id: FigureId;
  locale: Locale;
  eager?: boolean;
  sizes?: string;
}) {
  const t = FIGURE_COPY[locale];
  if (id === "farm")
    return (
      <figure className="shot-figure">
        <Screenshot name="farm-chat" locale={locale} alt={t.farm.chatAlt} ratio={[2160, 1350]} eager={eager} sizes={sizes} />
        <figcaption>{t.farm.chatCaption}</figcaption>
      </figure>
    );
  if (id === "gpu")
    return (
      <figure className="shot-figure">
        <Screenshot name="gpu-lab" locale={locale} alt={t.gpu.labAlt} ratio={[2160, 1286]} eager={eager} sizes={sizes} />
        <figcaption>{t.gpu.labCaption}</figcaption>
      </figure>
    );
  return null;
}
