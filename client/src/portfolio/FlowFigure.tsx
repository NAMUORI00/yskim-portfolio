import { Fragment, useId, useMemo, useState } from "react";
import type { FlowFigure as Figure } from "@/print/printModel";
import type { PortfolioCopy } from "./copy";

interface Step {
  title: string;
  sub?: string;
  note?: string;
  highlight?: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * 누르면 단계 설명이 나오는 구조도. 인쇄본과 같은 figure 자료를 쓰고,
 * 상자마다 적어 둔 note를 아래 설명 칸에 보여 줍니다.
 */
export function FlowFigure({ figure, copy }: { figure: Figure; copy: PortfolioCopy }) {
  const steps: Step[] = useMemo(
    () => [
      ...figure.rows.flatMap(row => row.nodes),
      ...(figure.outcomes ?? []).map(outcome => ({ title: outcome.title, sub: outcome.text, note: outcome.note })),
    ],
    [figure]
  );
  // 처음에는 강조한 상자(이 연구의 핵심 단계)의 설명을 보여 줍니다.
  const [selected, setSelected] = useState(() => Math.max(0, steps.findIndex(step => step.highlight)));
  const panelId = useId();
  const current = steps[selected] ?? steps[0];

  let order = -1;
  const box = (step: Step, extra = "") => {
    order += 1;
    const index = order;
    const on = index === selected;
    return (
      <button
        type="button"
        className={`pv-node${step.highlight ? " is-key" : ""}${on ? " is-on" : ""}${extra}`}
        aria-pressed={on}
        aria-controls={panelId}
        onClick={() => setSelected(index)}
      >
        <span className="pv-node-no" aria-hidden="true">
          {pad(index + 1)}
        </span>
        <b>{step.title}</b>
        {step.sub && <small>{step.sub}</small>}
      </button>
    );
  };

  const rows = figure.rows.map((row, r) => (
    <Fragment key={r}>
      <div className={`pv-lane${row.label ? "" : " is-solo"}`}>
        {row.label && <div className="pv-lane-label">{row.label}</div>}
        <div className="pv-nodes">
          {row.nodes.map((node, i) => (
            <Fragment key={i}>
              {i > 0 && <span className="pv-arrow" aria-hidden="true" />}
              {box(node)}
            </Fragment>
          ))}
        </div>
      </div>
      {figure.fallback?.row === r && (
        <p className={`pv-fallback${row.label ? "" : " is-solo"}`}>
          <b>{figure.fallback.title}</b>
          <span>{figure.fallback.text}</span>
        </p>
      )}
    </Fragment>
  ));

  return (
    <div className="pv-flow">
      {figure.boundary ? (
        <div className="pv-boundary">
          <span className="pv-boundary-label">{figure.boundary}</span>
          {rows}
        </div>
      ) : (
        rows
      )}
      {figure.outcomes && (
        <div className="pv-branch-wrap">
          {figure.outcomeLabel && <p className="pv-branch-label">{figure.outcomeLabel}</p>}
          <div className="pv-branch">
            {figure.outcomes.map((outcome, k) => (
              <Fragment key={k}>{box({ title: outcome.title, sub: outcome.text, note: outcome.note }, k === 0 ? " is-yes" : " is-no")}</Fragment>
            ))}
          </div>
        </div>
      )}
      {current && (
        <div className="pv-explain" id={panelId} role="status" aria-live="polite">
          <div className="pv-explain-head">
            <b>{current.title}</b>
            <span>{copy.stepOf(selected + 1, steps.length)}</span>
          </div>
          <div>
            <p>{current.note || current.sub || ""}</p>
            <span className="pv-explain-hint">{copy.stepHint}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** 부분 갱신 예시 표. 인쇄본의 예시와 같은 자료입니다. */
export function ExampleTable({ example, copy }: { example: NonNullable<Figure["example"]>; copy: PortfolioCopy }) {
  return (
    <table className="pv-table pv-example">
      <caption>{copy.exampleCaption(example.changed)}</caption>
      <thead>
        <tr>
          <th scope="col">{copy.sensor}</th>
          <th scope="col">{copy.fullRegeneration}</th>
          <th scope="col">{copy.partialUpdate}</th>
        </tr>
      </thead>
      <tbody>
        {example.sentences.map(sentence => {
          const changed = sentence.sensor === example.changed;
          const next = sentence.after ?? sentence.before;
          return (
            <tr key={sentence.sensor}>
              <td className="pv-when">{sentence.sensor}</td>
              <td className="is-rewritten">
                {next} <span className="pv-mark">{copy.regenerated}</span>
              </td>
              <td className={changed ? "is-rewritten" : "is-kept"}>
                {changed ? next : sentence.before} <span className="pv-mark">{changed ? copy.regenerated : copy.kept}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
