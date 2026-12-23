import { R as classifyDoubaoFailure, _ as DoubaoUpstreamError } from "./doubao-upstream-DPTHYioT.js";
type CheckStatus = 'ok' | 'fail' | 'skip';
interface DoctorCheck {
  name: string;
  status: CheckStatus;
  detail: string;
  data?: Record<string, unknown>;
}
interface DoctorReport {
  ok: boolean;
  plugin: string;
  checks: DoctorCheck[];
}
/** Run every check. Never throws: a failed check is data, not a crash. */
declare function runDoctor(): Promise<DoctorReport>;
export { CheckStatus, DoctorCheck, DoctorReport, DoubaoUpstreamError, classifyDoubaoFailure, runDoctor };