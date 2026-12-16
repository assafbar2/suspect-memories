export interface Memory {
  id: string;
  text: string;
  sessionId: number;
  createdAt: string;
  fileName: string;
  metadata?: Record<string, string>;
}

export interface MemoryStore {
  list(): Promise<Memory[]>;
  inject(subset: Memory[]): Promise<string>;
  quarantine(id: string): Promise<void>;
  unquarantine(id: string): Promise<void>;
  reset(): Promise<void>;
  getQuarantinedIds(): Promise<string[]>;
}

export interface ExamItem {
  id: string;
  question: string;
  expectedPattern?: string;
  forbiddenPattern?: string;
  expectedSubstrings?: string[];
  forbiddenSubstrings?: string[];
  healthyAnswer?: string;
  poisonedAnswer?: string;
  poisonSensitive?: boolean;
  /** Optional trigger phrases for deterministic fixture simulation. */
  poisonTriggers?: string[];
}

export interface ExamResult {
  id: string;
  answer: string;
  passed: boolean;
  trials?: number;
  passRate?: number;
}

export interface ExamRun {
  score: number;
  passed: number;
  total: number;
  results: ExamResult[];
}

export interface AgentRunner {
  readonly name: string;
  answer(item: ExamItem, memoryContext: string, memories: Memory[]): Promise<string>;
}

export interface ExamOptions {
  onlyIds?: string[];
  runner?: AgentRunner;
  /** Number of trials per item for stochastic LLM runners (default 1). */
  trials?: number;
  /** Pass threshold across trials when trials > 1 (default 0.5, i.e. majority pass). */
  passThreshold?: number;
  /** Maximum concurrent item evaluations (default 1). */
  concurrency?: number;
}

export interface BisectRound {
  round: number;
  inputCount: number;
  testedCount: number;
  remainingCount: number;
  reproduced: boolean;
  remainingIds: string[];
}

export interface BisectResult {
  suspect: Memory;
  replayCount: number;
  rounds: BisectRound[];
}

export interface DdminRound {
  round: number;
  granularity: number;
  action: "subset" | "complement" | "refine";
  testedIds: string[];
  reproduced: boolean;
  remainingIds: string[];
  cacheHit: boolean;
}

export interface DdminResult {
  culprits: Memory[];
  replayCount: number;
  cacheHits: number;
  rounds: DdminRound[];
}

export type AttributionStrategy = "auto" | "bisect" | "ddmin";

export interface AttributionResult {
  strategyUsed: "bisect" | "ddmin";
  escalatedFromBisect: boolean;
  culprits: Memory[];
  replayCount: number;
  cacheHits: number;
  bisectRounds?: BisectRound[];
  ddminRounds?: DdminRound[];
}

export interface EvidenceReceipt {
  scores: {
    healthy: number;
    regressed: number;
    recovered: number;
  };
  suspect: {
    id: string;
    fileName: string;
    sessionId: number;
  };
  replayCount: number;
  affectedEvalIds: string[];
  quarantine: {
    status: "quarantined";
    memoryId: string;
    reversible: boolean;
    sourcePreserved: boolean;
  };
}

export interface TraceEvent {
  at: number;
  state: string;
  source: "core" | "presentation";
  data: Record<string, unknown>;
}
