import type { CurriculumNode } from "@mechatronics/domain";

export interface VirtualLabSubmission {
  serialOutput?: string;
  diagramJson?: string;
  checklistConfirmed?: boolean;
  summary?: string;
}

export interface VirtualLabVerifyResult {
  passed: boolean;
  score: number;
  mistakeTags: string[];
  feedback: string;
}

export function verifyVirtualLabSubmission(
  node: CurriculumNode,
  submission: VirtualLabSubmission
): VirtualLabVerifyResult {
  const lab = node.resources.virtualLab;
  const mistakeTags: string[] = [];

  if (lab.simulator === "wokwi") {
    const serial = (submission.serialOutput ?? "").trim();
    if (lab.expectedSerialOutput) {
      const regex = new RegExp(lab.expectedSerialOutput, "i");
      if (!regex.test(serial)) {
        mistakeTags.push("serial_output_mismatch");
      }
    } else if (!serial) {
      mistakeTags.push("missing_serial_output");
    }

    if (submission.diagramJson && submission.diagramJson.trim().length > 0) {
      try {
        const parsed = JSON.parse(submission.diagramJson) as {
          parts?: Array<{ type?: string }>;
          connections?: unknown[];
        };
        const partTypes = new Set(
          (parsed.parts ?? []).map((p) => p.type ?? "")
        );
        for (const reqPart of lab.requiredParts ?? []) {
          if (!partTypes.has(reqPart)) {
            mistakeTags.push(`missing_part_${reqPart}`);
          }
        }
        if (!Array.isArray(parsed.connections) || parsed.connections.length === 0) {
          mistakeTags.push("empty_diagram_connections");
        }
      } catch {
        mistakeTags.push("invalid_diagram_json");
      }
    } else if (!submission.checklistConfirmed) {
      mistakeTags.push("missing_diagram_or_checklist");
    }

    const passed = mistakeTags.length === 0;
    return {
      passed,
      score: passed ? 100 : 0,
      mistakeTags,
      feedback: passed
        ? `Wokwi simulation verified (${lab.expectedSerialOutput ?? "Serial OK"}).`
        : `Verification failed: ${mistakeTags.join(", ")}.`,
    };
  }

  // Falstad, FreeCAD, KiCad, Embedded Linux labs
  const hasChecklist = submission.checklistConfirmed === true;
  const hasSummary = (submission.summary ?? "").trim().length >= 10;
  if (!hasChecklist) mistakeTags.push("virtual_checklist_incomplete");
  if (!hasSummary) mistakeTags.push("missing_deliverable_summary");

  const passed = mistakeTags.length === 0;
  return {
    passed,
    score: passed ? 100 : 0,
    mistakeTags,
    feedback: passed
      ? `${lab.simulator.toUpperCase()} deliverable verified.`
      : `Please complete the simulator checklist and include at least a short deliverable summary.`,
  };
}
