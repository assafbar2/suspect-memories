export interface Memory {
  id: string;
  text: string;
  sessionId: number;
  createdAt: string;
  fileName: string;
}

export interface ExamItem {
  id: string;
  question: string;
  expectedPattern: string;
  healthyAnswer: string;
  poisonedAnswer?: string;
  poisonSensitive?: boolean;
}

export interface ExamResult {
  id: string;
  answer: string;
  passed: boolean;
}

export interface ExamRun {
  score: number;
  passed: number;
  total: number;
  results: ExamResult[];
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
