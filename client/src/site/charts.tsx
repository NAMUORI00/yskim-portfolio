/* 결과 그래프. 값은 막대 옆에 적고, 색은 비교 대상과 결과를 나누는 데에만 씁니다. 제목은 바로 위의 결과 문장이 대신하므로 화면 낭독기에만 읽힙니다. */
import type { Chart } from "./schema";

function StackChart({ chart }: { chart: Extract<Chart, { type: "stack" }> }) {
  const total = Math.max(...chart.rows.map(row => row.values.reduce((sum, value) => sum + value, 0)));
  // 칸이 좁아 숫자가 들어가지 않는 값은 막대 위에 적습니다.
  const fits = (value: number) => value / total >= 0.08;
  return (
    <figure className="chart">
      <figcaption>
        <span className="sr-only">{chart.title}</span>
        <span className="chart-legend">
          {chart.parts.map((part, index) => (
            <span key={part}>
              <i className={`fill-${index}`} aria-hidden="true" />
              {part}
            </span>
          ))}
        </span>
      </figcaption>
      {chart.rows.map(row => (
        <div className="stack-row" key={row.label}>
          <p>
            <span className={row.strong ? "is-strong" : undefined}>{row.label}</span>
            <span className="stack-small">
              {row.values.map((value, index) => (fits(value) ? "" : `${chart.parts[index]} ${value}`)).filter(Boolean).join(", ")}
            </span>
          </p>
          <div className="stack-bar">
            {row.values.map((value, index) =>
              value > 0 ? (
                <span
                  key={chart.parts[index]}
                  className={`fill-${index}`}
                  style={{ width: `${(value / total) * 100}%` }}
                  title={`${chart.parts[index]} ${value}`}
                >
                  {fits(value) && (
                    <>
                      <span className="sr-only">{chart.parts[index]} </span>
                      {value}
                    </>
                  )}
                </span>
              ) : null
            )}
          </div>
        </div>
      ))}
    </figure>
  );
}

function BarChart({ chart }: { chart: Extract<Chart, { type: "bar" }> }) {
  return (
    <figure className="chart">
      <figcaption className="sr-only">{chart.title}</figcaption>
      <div className="bar-rows">
        {chart.rows.map(row => (
          <div className={`bar-row${row.strong ? " is-strong" : ""}`} key={row.label}>
            <span className="bar-label">{row.label}</span>
            <span className="bar-track">
              <span className="bar" style={{ width: `${(row.value / chart.max) * 100}%` }} title={`${row.label} ${row.display}`} />
              <span className="bar-value">{row.display}</span>
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}

export function ChartView({ chart }: { chart: Chart }) {
  return chart.type === "stack" ? <StackChart chart={chart} /> : <BarChart chart={chart} />;
}
