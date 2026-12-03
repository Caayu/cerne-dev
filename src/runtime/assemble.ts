import {
  CONTRACT_VERSION,
  REPORT_FORMAT,
  type Artifact,
  type BuildResult,
  type CaseResult,
  type ExecutionReport,
  type ExecutionRequest,
  type Isolation,
  type SandboxInfo,
  type Subject,
  type Toolchain,
} from './contract.ts';
import { hashSources } from './report.ts';
import { deriveStatus } from './verdict.ts';

export interface Produced {
  isolation: Isolation;
  platform: string;
  subject: Subject;
  request: ExecutionRequest;
  toolchain: Toolchain;
  flags: ExecutionReport['flags'];
  build: BuildResult;
  cases: CaseResult[];
  artifacts: Artifact[];
  sandbox?: SandboxInfo;
}

/** Monta o relatório de um executor do Cerne Runtime. O estado final é sempre derivado dos fatos. */
export async function assembleReport(p: Produced): Promise<ExecutionReport> {
  return {
    format: REPORT_FORMAT,
    version: CONTRACT_VERSION,
    origin: 'cerne-runtime',
    isolation: p.isolation,
    producedAt: new Date().toISOString(),
    platform: p.platform,
    subject: p.subject,
    sources: await hashSources(p.request.files),
    toolchain: p.toolchain,
    config: p.request.build,
    limits: p.request.limits,
    flags: p.flags,
    build: p.build,
    cases: p.cases,
    artifacts: p.artifacts,
    ...(p.sandbox ? { sandbox: p.sandbox } : {}),
    status: deriveStatus(p.build, p.cases),
  };
}
