/*
 * 프로젝트마다 한 장씩 두는 그림. 글은 HTML 로, 장면과 아이콘은 SVG 로 그려 좁은 화면에서도 글자 크기가 줄지 않습니다.
 * 대시보드, 관리 화면, 앱은 실제 화면을 캡처한 이미지입니다.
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
import { Album, PhoneShots, ShotGrid } from "../Album";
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
  return <Icon size={18} strokeWidth={1.7} aria-hidden="true" />;
};

interface FigureProps {
  locale: Locale;
}

function VlmFigure({ locale }: FigureProps) {
  const t = FIGURE_COPY[locale].vlm;
  return (
    <div className="fig fig-vlm">
      <p className="fig-question">
        <MessageSquareText size={15} strokeWidth={1.8} aria-hidden="true" />
        {t.question}
      </p>
      <div className="fig-pair">
        <div>
          <CctvScene label={t.seen.scene} />
          <p className="fig-verdict is-good">
            <CircleCheck size={16} strokeWidth={2} aria-hidden="true" />
            <strong>{t.seen.answer}</strong>
            <span>{t.seen.reason}</span>
          </p>
        </div>
        <div>
          <CctvScene hidden label={t.hidden.scene} />
          <p className="fig-verdict is-hold">
            <CircleSlash size={16} strokeWidth={2} aria-hidden="true" />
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

const mark = { size: 13, strokeWidth: 2.2, "aria-hidden": true } as const;

function RevisionFigure({ locale }: FigureProps) {
  const t = FIGURE_COPY[locale].revision;
  return (
    <div className="fig fig-revision">
      <p className="revision-sensor">
        <Thermometer size={16} strokeWidth={1.8} aria-hidden="true" />
        {t.sensor}
        <strong>
          18.81°C
          <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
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
  const [question, ...steps] = t.flow;
  return (
    <div className="fig fig-ondevice" role="group" aria-label={t.label}>
      <div className="phone">
        <p className="phone-name">{t.device}</p>
        <p className="phone-question">
          <MessageSquareText size={15} strokeWidth={1.8} aria-hidden="true" />
          {question.title}
        </p>
        {steps.map(step => (
          <div key={step.title}>
            <ArrowDown className="phone-arrow" size={13} strokeWidth={2} aria-hidden="true" />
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
        <CircleSlash size={16} strokeWidth={2} />
        <i />
      </p>
      <p className="ondevice-server">
        <CloudOff size={30} strokeWidth={1.4} aria-hidden="true" />
        <strong>{t.server}</strong>
        <span>{t.blocked}</span>
      </p>
    </div>
  );
}

/** 대표 그림. 화면이 있는 프로젝트는 실제 화면을 둡니다. */
export function ProjectFigure({ id, locale, eager, wide }: FigureProps & { id: FigureId; eager?: boolean; wide?: boolean }) {
  const t = FIGURE_COPY[locale];
  switch (id) {
    case "vlm":
      return <VlmFigure locale={locale} />;
    case "rag":
      return <RagFigure locale={locale} />;
    case "revision":
      return <RevisionFigure locale={locale} />;
    case "ondevice":
      return <PhoneShots shots={t.ondevice.shots} locale={locale} eager={eager} />;
    case "farm":
    case "gpu":
      return <Album shots={t[id].shots} locale={locale} eager={eager} wide={wide} />;
  }
}

/** 인쇄본의 대표 그림. 넘길 수 없으므로 컴퓨터 화면은 첫 장만 둡니다. */
export function PrintFigure({ id }: { id: FigureId }) {
  if (id === "farm" || id === "gpu") return <ShotGrid shots={FIGURE_COPY.ko[id].shots.slice(0, 1)} />;
  if (id === "ondevice") return <ShotGrid shots={FIGURE_COPY.ko.ondevice.shots} phone />;
  return <ProjectFigure id={id} locale="ko" />;
}

/** 인쇄본의 다음 쪽에 두는 나머지 화면 */
export const PrintShots = ({ id }: { id: "farm" | "gpu" }) => <ShotGrid shots={FIGURE_COPY.ko[id].shots.slice(1)} />;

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

const Arrow = () => <ArrowRight className="flow-arrow" size={16} strokeWidth={2} aria-hidden="true" />;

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

/** 처리 흐름. plain 은 링크 없이 가로로 그립니다(인쇄본). */
export function ProjectFlow({ id, locale, plain }: { id: FigureId; locale: Locale; plain?: boolean }) {
  const t = FIGURE_COPY[locale];
  if (id === "ondevice" && !plain) return <OndeviceFigure locale={locale} />;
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
