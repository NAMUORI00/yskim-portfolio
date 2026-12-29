/*
 * 서술로 정의한 폼. 칸의 종류(글, 고르기, 여러 개 고르기, 글 목록, 묶음, 묶음 목록)를 specs.ts 에 적어 두면
 * 이 파일이 입력 칸과 항목 추가, 삭제, 위아래 이동 단추를 그립니다.
 * 값은 JSON 그대로 다루고, 고치지 않은 열쇠와 그 순서는 건드리지 않습니다.
 */
import { useId, type ReactNode } from "react";

export interface Choice {
  value: string;
  label: string;
}

/** 고르기 칸이 쓰는 목록 */
export interface FormContext {
  projects: Choice[];
}

type Item = Record<string, unknown>;

export type Field =
  | { kind: "text"; label: string; multiline?: boolean; optional?: boolean; help?: string }
  | { kind: "picks"; label: string; options: Choice[]; help?: string }
  | { kind: "select"; label: string; options: (context: FormContext) => Choice[]; empty?: string; help?: string }
  | { kind: "strings"; label: string; help?: string; add?: string; multiline?: boolean }
  | { kind: "object"; label: string; fields: Record<string, Field>; optional?: boolean; make?: () => Item; help?: string }
  | { kind: "list"; label: string; item: Extract<Field, { kind: "object" }>; make: () => Item; title?: (item: Item, index: number) => string; optional?: boolean; help?: string; add?: string };

export const text = (label: string, more: Partial<Extract<Field, { kind: "text" }>> = {}): Field => ({ kind: "text", label, ...more });
export const long = (label: string, more: Partial<Extract<Field, { kind: "text" }>> = {}): Field => ({ kind: "text", label, multiline: true, ...more });
export const optional = (label: string, more: Partial<Extract<Field, { kind: "text" }>> = {}): Field => ({ kind: "text", label, optional: true, ...more });
export const group = (label: string, fields: Record<string, Field>, more: Partial<Extract<Field, { kind: "object" }>> = {}): Extract<Field, { kind: "object" }> => ({
  kind: "object",
  label,
  fields,
  ...more,
});

/** 묶음에 열쇠 하나를 씁니다. 있던 열쇠는 제자리에, 새 열쇠는 폼에 적힌 순서에 맞춰 넣습니다. undefined 는 열쇠를 지웁니다. */
export function setKey(target: Item, key: string, value: unknown, order: string[]): Item {
  if (value === undefined) {
    const { [key]: _removed, ...rest } = target;
    return rest;
  }
  if (key in target) return { ...target, [key]: value };
  const at = order.indexOf(key);
  const before = new Set(at < 0 ? order : order.slice(0, at));
  const after = new Set(at < 0 ? [] : order.slice(at + 1));
  const keys = Object.keys(target);
  // 폼 순서로 앞선 열쇠 가운데 마지막 것 뒤에, 그런 열쇠가 없으면 뒤따르는 첫 열쇠 앞에 넣습니다.
  let place = -1;
  keys.forEach((existing, index) => {
    if (before.has(existing)) place = index + 1;
  });
  if (place === -1) place = keys.findIndex(existing => after.has(existing));
  if (place === -1) place = keys.length;
  const out: Item = {};
  keys.forEach((existing, index) => {
    if (index === place) out[key] = value;
    out[existing] = target[existing];
  });
  if (place >= keys.length) out[key] = value;
  return out;
}

export function moved<T>(list: T[], index: number, delta: number): T[] {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

function rows(value: string): number {
  return Math.min(12, Math.max(2, Math.ceil(value.length / 58) + (value.match(/\n/g)?.length ?? 0)));
}

function Label({ label, help, htmlFor }: { label: string; help?: string; htmlFor?: string }) {
  return (
    <span className="ad-label">
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}
      {help && <small>{help}</small>}
    </span>
  );
}

function RowTools({ index, count, onMove, onRemove, what }: { index: number; count: number; onMove: (delta: number) => void; onRemove: () => void; what: string }) {
  const act = (run: () => void) => (event: { preventDefault: () => void; stopPropagation: () => void }) => {
    event.preventDefault();
    event.stopPropagation();
    run();
  };
  return (
    <span className="ad-tools">
      <button type="button" onClick={act(() => onMove(-1))} disabled={index === 0} aria-label={`${what} 위로`} title="위로">
        ▲
      </button>
      <button type="button" onClick={act(() => onMove(1))} disabled={index === count - 1} aria-label={`${what} 아래로`} title="아래로">
        ▼
      </button>
      <button type="button" className="ad-danger" onClick={act(onRemove)} aria-label={`${what} 삭제`}>
        삭제
      </button>
    </span>
  );
}

export function StringList({ label, help, add, multiline, value, onChange }: { label: string; help?: string; add?: string; multiline?: boolean; value: string[]; onChange: (next: string[]) => void }) {
  return (
    <div className="ad-field ad-strings">
      <Label label={label} help={help} />
      <ol>
        {value.map((item, index) => (
          <li key={index}>
            {multiline ? (
              <textarea value={item} rows={rows(item)} aria-label={`${label} ${index + 1}`} onChange={event => onChange(value.map((old, at) => (at === index ? event.target.value : old)))} />
            ) : (
              <input type="text" value={item} aria-label={`${label} ${index + 1}`} onChange={event => onChange(value.map((old, at) => (at === index ? event.target.value : old)))} />
            )}
            <RowTools index={index} count={value.length} what={`${label} ${index + 1}`} onMove={delta => onChange(moved(value, index, delta))} onRemove={() => onChange(value.filter((_, at) => at !== index))} />
          </li>
        ))}
      </ol>
      <button type="button" className="ad-add" onClick={() => onChange([...value, ""])}>
        {add ?? "항목 추가"}
      </button>
    </div>
  );
}

interface EditorProps {
  field: Field;
  value: unknown;
  onChange: (next: unknown) => void;
  context: FormContext;
  /** 묶음의 테두리와 제목을 그리지 않습니다 (목록 항목 안에서 씁니다) */
  bare?: boolean;
}

function ObjectFields({ field, value, onChange, context }: { field: Extract<Field, { kind: "object" }>; value: Item; onChange: (next: Item) => void; context: FormContext }) {
  const order = Object.keys(field.fields);
  return (
    <>
      {order.map(key => (
        <FieldEditor key={key} field={field.fields[key]} value={value[key]} context={context} onChange={next => onChange(setKey(value, key, next, order))} />
      ))}
    </>
  );
}

export function FieldEditor({ field, value, onChange, context, bare }: EditorProps): ReactNode {
  const id = useId();
  switch (field.kind) {
    case "text": {
      const current = typeof value === "string" ? value : "";
      const change = (next: string) => onChange(field.optional && next === "" ? undefined : next);
      return (
        <div className="ad-field">
          <Label label={field.label} help={field.help} htmlFor={id} />
          {field.multiline ? <textarea id={id} value={current} rows={rows(current)} onChange={event => change(event.target.value)} /> : <input id={id} type="text" value={current} onChange={event => change(event.target.value)} />}
        </div>
      );
    }
    case "picks": {
      const list = Array.isArray(value) ? (value as string[]) : [];
      const nameOf = (id: string) => field.options.find(choice => choice.value === id)?.label ?? `${id} (목록에 없음)`;
      return (
        <div className="ad-field ad-strings">
          <Label label={field.label} help={field.help} />
          <ol>
            {list.map((item, index) => (
              <li key={item}>
                <span className="ad-pick">{nameOf(item)}</span>
                <RowTools index={index} count={list.length} what={nameOf(item)} onMove={delta => onChange(moved(list, index, delta))} onRemove={() => onChange(list.filter((_, at) => at !== index))} />
              </li>
            ))}
          </ol>
          <select value="" aria-label={`${field.label} 추가`} onChange={event => event.target.value && onChange([...list, event.target.value])}>
            <option value="">추가할 항목 고르기</option>
            {field.options
              .filter(choice => !list.includes(choice.value))
              .map(choice => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
          </select>
        </div>
      );
    }
    case "select": {
      const current = typeof value === "string" ? value : "";
      const choices = field.options(context);
      return (
        <div className="ad-field">
          <Label label={field.label} help={field.help} htmlFor={id} />
          <select id={id} value={current} onChange={event => onChange(event.target.value)}>
            {(field.empty !== undefined || !choices.some(choice => choice.value === current)) && <option value="">{field.empty ?? "고르세요"}</option>}
            {!choices.some(choice => choice.value === current) && current !== "" && <option value={current}>{current} (목록에 없음)</option>}
            {choices.map(choice => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        </div>
      );
    }
    case "strings":
      return <StringList label={field.label} help={field.help} add={field.add} multiline={field.multiline} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} />;
    case "object": {
      if (value === undefined || value === null) {
        if (!field.optional) return null;
        return (
          <div className="ad-field">
            <button type="button" className="ad-add" onClick={() => onChange(field.make?.() ?? {})}>
              {field.label} 추가
            </button>
            {field.help && <small className="ad-help">{field.help}</small>}
          </div>
        );
      }
      const body = <ObjectFields field={field} value={value as Item} onChange={onChange} context={context} />;
      if (bare) return body;
      return (
        <fieldset className="ad-group">
          <legend>
            {field.label}
            {field.optional && (
              <button
                type="button"
                className="ad-danger"
                onClick={() => {
                  if (window.confirm(`${field.label}을(를) 지울까요?`)) onChange(undefined);
                }}
              >
                삭제
              </button>
            )}
          </legend>
          {field.help && <small className="ad-help">{field.help}</small>}
          {body}
        </fieldset>
      );
    }
    case "list": {
      const list = Array.isArray(value) ? (value as Item[]) : [];
      const write = (next: Item[]) => onChange(field.optional && next.length === 0 ? undefined : next);
      return (
        <div className="ad-list">
          <div className="ad-list-head">
            <Label label={`${field.label} (${list.length})`} help={field.help} />
          </div>
          {list.map((item, index) => {
            const title = field.title?.(item, index) || `${index + 1}번`;
            return (
              <details className="ad-item" key={index}>
                <summary>
                  <span className="ad-item-title">
                    <i>{index + 1}</i>
                    {title}
                  </span>
                  <RowTools
                    index={index}
                    count={list.length}
                    what={title}
                    onMove={delta => write(moved(list, index, delta))}
                    onRemove={() => {
                      if (window.confirm(`"${title}" 항목을 지울까요?`)) write(list.filter((_, at) => at !== index));
                    }}
                  />
                </summary>
                <div className="ad-item-body">
                  <FieldEditor field={field.item} value={item} context={context} bare onChange={next => write(list.map((old, at) => (at === index ? (next as Item) : old)))} />
                </div>
              </details>
            );
          })}
          <button type="button" className="ad-add" onClick={() => write([...list, field.make()])}>
            {field.add ?? `${field.label} 추가`}
          </button>
        </div>
      );
    }
  }
}
