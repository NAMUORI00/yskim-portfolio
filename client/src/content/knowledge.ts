import stackLayout from "@content/skills.json";
import catalog from "@content/knowledge/catalog.json";
import supplemental from "@content/knowledge/supplemental.json";
import type { PortfolioContent, KnowledgeRecord, SkillGroup } from "./types";
import type { DomainDef, DomainId, KnowledgeNodeDef, KnowledgeEdgeDef, EvidenceSourceDef } from "./knowledgeTypes";

export interface KnowledgeCatalog { domains: DomainDef[]; nodes: Omit<KnowledgeNodeDef,"claims">[]; sources: EvidenceSourceDef[] }
export const knowledgeCatalog = catalog as unknown as KnowledgeCatalog;

/** 지식 계산이 읽는 원본 세 가지. 기본값은 저장소의 파일이고, 편집 화면(/admin)은 저장 전 초안을 넘깁니다. */
export interface KnowledgeSources { catalog: KnowledgeCatalog; supplemental: Record<string, KnowledgeRecord>; layout: SkillGroup[] }
export const bundledKnowledge: KnowledgeSources = { catalog: knowledgeCatalog, supplemental: supplemental as unknown as Record<string, KnowledgeRecord>, layout: stackLayout };

export function knowledgeRecords(content: PortfolioContent, publicOnly = true, sources: KnowledgeSources = bundledKnowledge): Record<string, KnowledgeRecord> {
  const records: Record<string, KnowledgeRecord> = {};
  for (const [id, record] of Object.entries(sources.supplemental)) {
    const def = sources.catalog.sources.find(s => s.id === id);
    const path = def?.href?.match(/^\/(projects|research)\/([^/#]+)/);
    if (publicOnly && path) {
      const entries = path[1] === "projects" ? content.projects : content.research;
      if (!entries.some(e => e.slug === path[2] && e.status === "published")) continue;
    }
    records[id] = record as KnowledgeRecord;
  }
  for (const [prefix, entries] of [["project", content.projects], ["research", content.research]] as const) {
    for (const entry of entries) if (entry.knowledge && (!publicOnly || entry.status === "published")) records[`${prefix}:${entry.slug}`] = entry.knowledge;
  }
  for (const entry of content.education) if (entry.id && entry.knowledge && (!publicOnly || entry.status === "published")) records[entry.id] = entry.knowledge;
  return records;
}

export function materializeKnowledge(content: PortfolioContent, sources: KnowledgeSources = bundledKnowledge) {
  const records = knowledgeRecords(content, true, sources);
  const nodes: KnowledgeNodeDef[] = sources.catalog.nodes.map(def => ({...def, claims: Object.entries(records).flatMap(([source, r]) => r.claims.filter(c=>c.node===def.id).map(({node,...claim})=>({...claim,source})))}));
  const edges: KnowledgeEdgeDef[] = Object.entries(records).flatMap(([source,r])=>r.relations.map(e=>({...e,source})));
  return { nodes, edges };
}

/** 목록(skills.json)에 적지 않은 기술이 붙는 묶음 번호. 분야로 정합니다. */
export const STACK_GROUP_BY_DOMAIN: Record<DomainId, number> = {ml:0,retrieval:0,media:0,backend:1,frontend:1,data:2,device:3,infra:4};

/** Technical stack is a view of the same recorded knowledge, not a second editable inventory. */
export function knowledgeSkills(content: PortfolioContent, sources: KnowledgeSources = bundledKnowledge) {
  const {nodes} = materializeKnowledge(content, sources);
  const active = nodes.filter(n => (n.stack || n.kind === "tech") && n.claims.length);
  const names = new Set(active.map(n => n.stack ?? n.label.ko));
  const groups = sources.layout.map(g => ({label:g.label,items:g.label === "아이디어 구체화와 팀 개발 진행" ? [...g.items] : g.items.filter(name=>names.has(name))}));
  const placed = new Set(groups.flatMap(g=>g.items));
  for(const node of active) { const name=node.stack ?? node.label.ko; const group=groups[STACK_GROUP_BY_DOMAIN[node.domain]]; if(!placed.has(name)&&group) {group.items.push(name);placed.add(name);} }
  return groups.filter(g=>g.items.length);
}
