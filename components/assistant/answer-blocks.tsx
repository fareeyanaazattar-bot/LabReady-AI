import { AlertTriangle, ArrowUpRight, Info, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { AnswerBlock } from "@/lib/assistant";
import { cn } from "@/lib/utils";

/**
 * Rendering an answer.
 *
 * The block union is the contract: content decides *what* is shown, this file
 * decides how each kind looks, and no content module can introduce a heading
 * level, a colour or a font the design system does not already have. Formulas
 * and numbers are monospaced because they are read character by character.
 */

function BlockLabel({ children }: { children: string }) {
  return (
    <h4 className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
      {children}
    </h4>
  );
}

function Notice({
  tone,
  text,
}: {
  tone: "info" | "warn" | "safety";
  text: string;
}) {
  const Icon = tone === "safety" ? ShieldAlert : tone === "warn" ? AlertTriangle : Info;

  return (
    <div
      data-notice={tone}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13px] leading-6",
        tone === "safety"
          ? "border-warn/40 bg-warn-soft text-warn-ink"
          : tone === "warn"
            ? "border-warn/30 bg-warn-soft/60 text-warn-ink"
            : "border-line bg-surface-2 text-ink-soft",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function OneBlock({ block }: { block: AnswerBlock }) {
  switch (block.kind) {
    case "paragraph":
      return <p className="text-[15px] leading-7 text-ink-soft">{block.text}</p>;

    case "heading": {
      const Heading = block.level === 2 ? "h3" : "h4";
      return (
        <Heading className="font-semibold tracking-tight text-ink">
          {block.text}
        </Heading>
      );
    }

    case "code":
      return (
        <pre className="overflow-x-auto rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] leading-6 text-ink">
          <code data-language={block.language}>{block.text}</code>
        </pre>
      );

    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <div className="flex flex-col gap-2">
          {block.title ? <BlockLabel>{block.title}</BlockLabel> : null}
          <List
            className={cn(
              "flex flex-col gap-1.5 pl-5 text-[14px] leading-6 text-ink-soft",
              block.ordered ? "list-decimal" : "list-disc",
            )}
          >
            {block.items.map((item, index) => (
              <li key={index} className="pl-0.5 marker:text-ink-muted">
                {item}
              </li>
            ))}
          </List>
        </div>
      );
    }

    case "formula":
      return (
        <figure className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface-2 px-4 py-3.5">
          <p className="font-mono text-[15px] font-medium leading-6 text-ink">
            {block.expression}
          </p>
          {block.caption ? (
            <figcaption className="text-[12px] leading-5 text-ink-muted">
              {block.caption}
            </figcaption>
          ) : null}
          {block.variables && block.variables.length > 0 ? (
            <dl className="grid gap-1 border-t border-line pt-2.5 text-[12px] leading-5">
              {block.variables.map((variable) => (
                <div key={variable.symbol} className="flex flex-wrap gap-x-2">
                  <dt className="font-mono font-medium text-ink">{variable.symbol}</dt>
                  <dd className="text-ink-soft">
                    {variable.meaning}
                    {variable.unit ? ` (${variable.unit})` : ""}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          {block.note ? (
            <p className="text-[12px] leading-5 text-ink-muted">{block.note}</p>
          ) : null}
        </figure>
      );

    case "values": {
      const primary =
        block.items.find((item) => item.symbol === block.primary) ?? block.items[0];
      const supporting = block.items.filter((item) => item !== primary);

      return (
        <div className="flex flex-col gap-3">
          <BlockLabel>{block.title}</BlockLabel>

          <div
            data-primary={primary.symbol}
            className="rounded-xl border border-teal/25 bg-teal-soft px-4 py-3.5"
          >
            <p className="text-[12px] font-medium text-teal-strong">{primary.label}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-ink">
              {primary.formatted}
            </p>
          </div>

          {supporting.length > 0 ? (
            <dl className="grid gap-2 sm:grid-cols-2">
              {supporting.map((item) => (
                <div
                  key={item.symbol}
                  className="rounded-xl border border-line bg-panel px-3.5 py-2.5"
                >
                  <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 font-mono text-[14px] font-medium text-ink">
                    {item.formatted}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      );
    }

    case "working":
      return (
        <div className="flex flex-col gap-2">
          <BlockLabel>{block.title}</BlockLabel>
          <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
            {block.steps.map((step, index) => (
              <li key={index} className="bg-panel px-4 py-3">
                <p className="flex items-center gap-2 text-[12px] font-medium text-ink-soft">
                  <span className="font-mono text-[11px] text-ink-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {step.label}
                </p>
                <p className="mt-1.5 font-mono text-[13px] leading-6 text-ink">
                  {step.formula}
                </p>
                <p className="font-mono text-[13px] leading-6 text-ink-soft">
                  {step.substitution}
                </p>
                <p className="font-mono text-[13px] font-medium leading-6 text-accent-strong">
                  {step.result}
                </p>
              </li>
            ))}
          </ol>
        </div>
      );

    case "viva":
      return (
        <div className="flex flex-col gap-2.5">
          {block.items.map((item) => (
            <article
              key={item.id}
              data-viva={item.id}
              className="rounded-xl border border-line bg-panel px-4 py-3.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="accent">{item.topic}</Badge>
                <Badge tone="neutral">{item.difficulty}</Badge>
              </div>
              <p className="mt-2 text-[14px] font-medium leading-6 text-ink">
                {item.question}
              </p>
              <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">{item.answer}</p>
              {item.formula ? (
                <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 font-mono text-[12px] leading-5 text-ink">
                  {item.formula}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      );

    case "sources":
      return (
        <div className="flex flex-col gap-2">
          <BlockLabel>{block.title ?? "Sources"}</BlockLabel>
          <ul className="flex flex-col gap-1.5">
            {block.items.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-source-host={source.host}
                  className="group flex items-start gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-[13px] leading-6 transition-colors duration-150 hover:border-accent/40 hover:text-accent-strong"
                >
                  <ArrowUpRight
                    aria-hidden="true"
                    className="mt-1 size-3.5 shrink-0 text-ink-muted transition-colors group-hover:text-accent-strong"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink group-hover:text-accent-strong">
                      {source.title}
                    </span>
                    <span className="block truncate font-mono text-[11px] text-ink-muted">
                      {source.host}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      );

    case "citations":
      // Not links. A dataset row has no URL, and giving it one would be a
      // fabricated source — so the row is named, and nothing pretends to be a page.
      return (
        <div className="flex flex-col gap-2">
          <BlockLabel>{block.title ?? "Dataset rows cited"}</BlockLabel>
          <ul className="flex flex-col gap-1.5">
            {block.items.map((citation) => (
              <li
                key={`${citation.dataset}-${citation.rowId}`}
                data-citation={citation.rowId}
                className="flex flex-wrap items-baseline gap-x-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12px] leading-5"
              >
                {citation.label ? (
                  <span className="font-mono font-medium text-ink">[{citation.label}]</span>
                ) : null}
                <span className="font-medium text-ink-soft">{citation.dataset}</span>
                <span className="font-mono text-[11px] text-ink-muted">
                  row {citation.rowId.slice(0, 8)}
                </span>
                {citation.score !== null ? (
                  <span className="font-mono text-[11px] text-ink-muted">
                    relevance {citation.score.toFixed(2)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      );

    case "notice":
      return <Notice tone={block.tone} text={block.text} />;

    default:
      return null;
  }
}

export function AnswerBlocks({ blocks }: { blocks: readonly AnswerBlock[] }) {
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, index) => (
        <div key={index} data-block={block.kind}>
          <OneBlock block={block} />
        </div>
      ))}
    </div>
  );
}
