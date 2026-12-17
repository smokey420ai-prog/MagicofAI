"use client";

/*
 * Intelligence API client (RAG, agent workforce, voice, proof pipeline).
 * All calls go to the FastAPI backend via lib/backend helpers and degrade
 * gracefully: when the backend is not configured or returns an error the
 * call resolves to { live: false }, so the UI shows an honest
 * "not connected yet" state instead of pretending data is live.
 */

import { backendGet, backendPost, type BackendResult } from "./backend";

export interface RagHit {
  document_id: string;
  title?: string | null;
  source?: string | null;
  project_id?: string | null;
  snippet: string;
  score: number;
  created_at?: string | null;
}

export interface RagDocument {
  document_id: string;
  title?: string | null;
  source?: string | null;
  project_id?: string | null;
  chars: number;
  created_at?: string | null;
}

export interface CanonConflict {
  about: string;
  attribute: string;
  values: { value: string; facts: string[] }[];
}

export interface AgentStep {
  id: string;
  role: string;
  content: string;
  score?: number | null;
  acceptance?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface AgentRun {
  id: string;
  task: string;
  department: string;
  status: string;
  attempts: number;
  best_score?: number | null;
  result?: { draft?: string; department?: string; stub?: boolean } | null;
  eval_report?: {
    passed?: boolean;
    best_score?: number;
    attempts_made?: number;
    grounding_citations?: RagHit[];
    stub?: boolean;
    note?: string;
  } | null;
  created_at?: string | null;
  steps: AgentStep[];
}

export interface PipelineStep {
  step: number;
  name: string;
  provider?: string | null;
  model?: string | null;
  stub?: boolean;
  output?: string;
  acceptance?: { output_type?: string; passed?: boolean | null; checks?: { name: string; passed?: boolean | null; detail?: string }[] } | null;
  formal_acceptance?: { output_type?: string; passed?: boolean | null; checks?: { name: string; passed?: boolean | null; detail?: string }[] } | null;
  image_ref?: string;
  project_id?: string;
  note?: string;
}

export interface PipelineRun {
  project_id: string;
  title: string;
  brief: string;
  stub: boolean;
  status: string;
  steps: PipelineStep[];
  project?: { id: string; title: string; kind: string; status: string; created_at?: string | null } | null;
}

export interface Project {
  id: string;
  title: string;
  kind: string;
  status: string;
  brief?: string | null;
  story_text?: string | null;
  character_sheet?: { text?: string } | null;
  image_ref?: string | null;
  meta?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface VoiceStatus {
  tts_connected: boolean;
  tts_provider?: string | null;
  stt_connected: boolean;
  stt_provider?: string | null;
  stt_local_available?: boolean;
  note?: string;
}

export function ragSearch(q: string, topK = 5): Promise<BackendResult<RagHit[]>> {
  return backendGet<RagHit[]>(`/rag/search?q=${encodeURIComponent(q)}&top_k=${topK}`);
}

export function ragIngest(text: string, source: string, title?: string): Promise<BackendResult<RagDocument>> {
  return backendPost<RagDocument>("/rag/ingest", { text, source, title });
}

export function ragDocuments(): Promise<BackendResult<RagDocument[]>> {
  return backendGet<RagDocument[]>("/rag/documents");
}

export function canonConsistency(): Promise<BackendResult<{ checked_facts: number; conflicts: CanonConflict[]; consistent: boolean }>> {
  return backendGet("/rag/canon/consistency");
}

export function agentRoles(): Promise<BackendResult<{ roles: { role: string; description: string }[]; departments: string[]; pass_threshold: number }>> {
  return backendGet("/agents/roles");
}

export function runAgent(task: string, department: string, maxAttempts = 3): Promise<BackendResult<AgentRun>> {
  return backendPost<AgentRun>("/agents/runs", { task, department, max_attempts: maxAttempts }, { timeoutMs: 60000 });
}

export function agentRuns(): Promise<BackendResult<AgentRun[]>> {
  return backendGet<AgentRun[]>("/agents/runs");
}

export function runPipeline(brief: string, title?: string): Promise<BackendResult<PipelineRun>> {
  return backendPost<PipelineRun>("/pipeline/runs", { brief, title }, { timeoutMs: 60000 });
}

export function pipelineProjects(): Promise<BackendResult<Project[]>> {
  return backendGet<Project[]>("/pipeline/projects");
}

export function voiceStatus(): Promise<BackendResult<VoiceStatus>> {
  return backendGet<VoiceStatus>("/voice/status");
}
