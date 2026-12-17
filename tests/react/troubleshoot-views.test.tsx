import { renderToStaticMarkup } from "react-dom/server";

import { DescribeProblem } from "@/components/troubleshoot/describe-problem";
import { DiagnosisFlow } from "@/components/troubleshoot/diagnosis-flow";
import { DiagnosisResult } from "@/components/troubleshoot/diagnosis-result";
import { ProblemPicker } from "@/components/troubleshoot/problem-picker";
import { SafetyNotice } from "@/components/troubleshoot/safety-notice";
import {
  PROBLEM_SUMMARIES,
  findConclusion,
  getProblem,
  maxDepth,
  walkPath,
  type DiagnosisAnswer,
} from "@/lib/troubleshoot";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer tests for the Troubleshooting Assistant.
 *
 * These render the real components with `react-dom/server` and assert on the
 * markup, so the prop → JSX mapping is covered — including the three states of
 * the guided flow: a question, a conclusion with a confirmed cause, and a
 * conclusion without one.
 *
 * What they do NOT cover is a live session: choosing an option, pressing Back
 * and watching the flow step backwards all need a DOM, and no DOM
 * implementation is installed in this project. Those paths are covered by the
 * pure engine suite (`tests/troubleshoot/engine.test.ts`), which is what the
 * components call.
 */

function decode(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function render(node: Parameters<typeof renderToStaticMarkup>[0]): string {
  return decode(renderToStaticMarkup(node));
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const noop = () => {};

function problem(id: string) {
  const found = getProblem(id);
  if (!found) throw new Error(`missing problem: ${id}`);
  return found;
}

/** Walk a flow to its conclusion, taking option `pick` at each check. */
function toConclusion(id: string, picks: readonly number[]): DiagnosisAnswer[] {
  const entry = problem(id);
  const answers: DiagnosisAnswer[] = [];
  let step = walkPath(entry, answers);

  for (const pick of picks) {
    if (!step.ok || step.conclusion) break;

    const current = step.steps[step.steps.length - 1];
    answers.push({ stepId: current.id, optionId: current.options[pick].id });
    step = walkPath(entry, answers);
  }

  return answers;
}

describe("fault picker", () => {
  const html = render(<ProblemPicker problems={PROBLEM_SUMMARIES} onStart={noop} />);

  it("offers search and every category with real counts", () => {
    expect(html).toContain("Search faults");
    expect(html).toContain("Select experiment");
    expect(html).toContain("Search experiments to see common faults");
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Filter faults by category"');
    expect(html).toContain("All categories");
    expect(html).toContain("Basic electrical circuits");
    expect(html).toContain("Electronic devices");
    expect(html).toContain("Operational amplifiers");
    expect(html).toContain("RC and RL circuits");
    expect(html).toContain("Measurement instruments");
    expect(html).toContain(`${PROBLEM_SUMMARIES.length} faults in the knowledge base.`);
  });

  it("renders one card per fault, each with a start action", () => {
    expect(count(html, "Start diagnosis")).toBe(PROBLEM_SUMMARIES.length);
    expect(count(html, "data-problem-id=")).toBe(PROBLEM_SUMMARIES.length);
    expect(html).toContain("LED not glowing");
    expect(html).toContain("Short circuit");
  });

  it("names the circuit and experiment a fault belongs to", () => {
    expect(html).toContain("PN Junction Diode Circuit");
    expect(html).toContain("PN Junction Diode Characteristics");
  });

  it("says so when nothing matches instead of showing an empty list", () => {
    const empty = render(<ProblemPicker problems={[]} onStart={noop} />);

    expect(empty).toContain("No fault matches that search");
    expect(empty).toContain("Clear filters");
  });
});

describe("problem description form", () => {
  const html = render(<DescribeProblem problems={PROBLEM_SUMMARIES} onStart={noop} />);

  it("offers every input the brief asks for", () => {
    expect(html).toContain("Describe the problem");
    expect(html).toContain("Category");
    expect(html).toContain("Known circuit or experiment");
    expect(html).toContain("What happens?");
    expect(html).toContain("Observed reading");
    expect(html).toContain("Expected reading");
    expect(html).toContain("Not sure — match my description");
  });

  it("provides example prompts without requiring them", () => {
    expect(html).toContain("Example problems");
    expect(html).toContain("The LED stays dark although the supply is on");
  });

  it("has a submit and a clear action, and no error state before submitting", () => {
    expect(html).toContain("Diagnose this problem");
    expect(html).toContain("Clear");
    expect(html).not.toContain('role="alert"');
  });
});

describe("guided flow", () => {
  it("shows the first check with its rationale and a progress indicator", () => {
    const entry = problem("led-not-glowing");
    const html = render(
      <DiagnosisFlow
        problem={entry}
        answers={[]}
        comparison={null}
        onAnswer={noop}
        onBack={noop}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain(entry.steps[0].question);
    expect(html).toContain("Why this check");
    expect(html).toContain(entry.steps[0].rationale);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("Check 1 of up to " + maxDepth(entry));
    expect(html).toContain('data-option-id="yes"');
    expect(html).toContain("Restart");
    expect(html).toContain("Choose another fault");
  });

  it("disables Back on the first check only", () => {
    const entry = problem("led-not-glowing");
    const first = render(
      <DiagnosisFlow
        problem={entry}
        answers={[]}
        comparison={null}
        onAnswer={noop}
        onBack={noop}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(count(first, 'disabled=""')).toBe(1);
  });

  it("lists the causes with their likelihood before anything is confirmed", () => {
    const entry = problem("led-not-glowing");
    const html = render(
      <DiagnosisFlow
        problem={entry}
        answers={[]}
        comparison={null}
        onAnswer={noop}
        onBack={noop}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain("Causes under consideration");
    expect(html).toContain("None is confirmed yet");
    expect(html).toContain("Likely");
    expect(html).toContain("Possible");
    expect(html).not.toContain("Cause confirmed");
  });

  it("carries the step's own safety line", () => {
    const entry = problem("led-not-glowing");
    const html = render(
      <DiagnosisFlow
        problem={entry}
        answers={[]}
        comparison={null}
        onAnswer={noop}
        onBack={noop}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain(entry.steps[0].safety ?? "___none___");
  });

  it("reports a flow it cannot follow instead of inventing a screen", () => {
    const entry = problem("led-not-glowing");
    const html = render(
      <DiagnosisFlow
        problem={entry}
        answers={[{ stepId: "orientation", optionId: "yes" }]}
        comparison={null}
        onAnswer={noop}
        onBack={noop}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain("This flow could not be followed");
  });
});

describe("diagnostic result", () => {
  it("reports a confirmed cause as confirmed, and nothing else", () => {
    const entry = problem("led-not-glowing");
    const answers = toConclusion("led-not-glowing", [0, 1]);
    const trace = walkPath(entry, answers);

    if (!trace.ok || !trace.conclusion) throw new Error("expected a conclusion");

    const html = render(
      <DiagnosisResult
        problem={entry}
        answers={answers}
        steps={trace.steps}
        conclusion={trace.conclusion}
        comparison={null}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain('data-confirmed="true"');
    expect(html).toContain("Cause confirmed");
    expect(html).toContain("Confirmed by your answers");
    expect(html).toContain(trace.conclusion.headline);
    expect(html).toContain("The LED is reverse-biased");
  });

  it("lists the actions, the prevention and the formulas", () => {
    const entry = problem("led-not-glowing");
    const answers = toConclusion("led-not-glowing", [0, 1]);
    const trace = walkPath(entry, answers);

    if (!trace.ok || !trace.conclusion) throw new Error("expected a conclusion");

    const html = render(
      <DiagnosisResult
        problem={entry}
        answers={answers}
        steps={trace.steps}
        conclusion={trace.conclusion}
        comparison={null}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain("What to do next");
    expect(html).toContain("How to stop it happening again");
    expect(html).toContain("Formulas that apply here");
    expect(html).toContain("I = 0 for V_AK < V_F");
    expect(html).toContain("Restart this diagnosis");
    expect(html).toContain("written rule base");
  });

  it("marks the ruled-out causes and keeps the rest as possible", () => {
    const entry = problem("led-not-glowing");
    const answers = toConclusion("led-not-glowing", [0, 1]);
    const trace = walkPath(entry, answers);

    if (!trace.ok || !trace.conclusion) throw new Error("expected a conclusion");

    const html = render(
      <DiagnosisResult
        problem={entry}
        answers={answers}
        steps={trace.steps}
        conclusion={trace.conclusion}
        comparison={null}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain("Ruled out by your answers");
    expect(html).toContain("Still possible");
  });

  it("does not claim a cause when the answers do not establish one", () => {
    const entry = problem("circuit-not-working");
    const answers = toConclusion("circuit-not-working", [0, 0, 0]);
    const trace = walkPath(entry, answers);

    if (!trace.ok || !trace.conclusion) throw new Error("expected a conclusion");

    expect(trace.conclusion.confirmedCauseId).toBeUndefined();

    const html = render(
      <DiagnosisResult
        problem={entry}
        answers={answers}
        steps={trace.steps}
        conclusion={trace.conclusion}
        comparison={null}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain('data-confirmed="false"');
    expect(html).toContain("No single cause confirmed");
    expect(html).not.toContain("Confirmed by your answers");
  });

  it("shows the reading comparison when one was supplied", () => {
    const entry = problem("zener-not-regulating");
    const conclusion = findConclusion(entry, "k-starved");
    if (!conclusion) throw new Error("missing conclusion");

    const html = render(
      <DiagnosisResult
        problem={entry}
        answers={[]}
        steps={[entry.steps[0]]}
        conclusion={conclusion}
        comparison="The observed reading is 16 % below the expected value."
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain("16 % below the expected value");
  });

  it("always shows the safety block beside the finding", () => {
    const entry = problem("rectifier-output-incorrect");
    const conclusion = findConclusion(entry, "k-diode");
    if (!conclusion) throw new Error("missing conclusion");

    const html = render(
      <DiagnosisResult
        problem={entry}
        answers={[]}
        steps={[entry.steps[0]]}
        conclusion={conclusion}
        comparison={null}
        onRestart={noop}
        onExit={noop}
      />,
    );

    expect(html).toContain("Before you act on this");
    expect(html).toContain("All connections are made with the mains switched off");
    expect(html).toContain("does not make a circuit safe");
  });
});

describe("safety notice", () => {
  it("states the isolation rule and refuses to certify safety", () => {
    const html = render(
      <SafetyNotice items={["Switch off before touching anything."]} />,
    );

    expect(html).toContain("Before you touch the circuit");
    expect(html).toContain("Switch off before touching anything.");
    expect(html).toContain("you cannot establish safety from a description");
  });
});
