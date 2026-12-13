/**
 * The workspace catalogue: one source of truth for the sidebar, the mobile
 * drawer and the dashboard grid.
 *
 * `status: "coming-soon"` entries are rendered as disabled rows and labelled
 * cards — never as links. A navigation item that leads nowhere is a lie about
 * what is built, so the honest label is part of the design, not a fallback.
 */

export type NavIcon =
  | "dashboard"
  | "assistant"
  | "flask"
  | "circuit"
  | "calculator"
  | "wrench"
  | "viva"
  | "report";

export type ToolStatus = "ready" | "coming-soon";

export type ToolSection = "workspace" | "lab";

export type Tool = {
  /** Stable key, also the planned route. */
  id: string;
  href: string;
  label: string;
  /** One line, written for the dashboard card. */
  description: string;
  icon: NavIcon;
  status: ToolStatus;
  section: ToolSection;
  /** Whether this tool earns a card on the dashboard. */
  onDashboard: boolean;
  /** Whether this tool appears in the sidebar. Every catalogue tool does today. */
  onNav?: boolean;
  /** For coming-soon tools: what it is actually waiting on. */
  awaiting?: string;
};

export const TOOLS: readonly Tool[] = [
  {
    id: "dashboard",
    href: "/",
    label: "Dashboard",
    description: "Lab overview and quick access to every tool.",
    icon: "dashboard",
    status: "ready",
    section: "workspace",
    onDashboard: false,
  },
  {
    id: "assistant",
    href: "/assistant",
    label: "AI Lab Assistant",
    description:
      "Ask about concepts, experiments, circuits, faults and calculations.",
    icon: "assistant",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
  {
    id: "experiments",
    href: "/experiments",
    label: "Experiment Guide",
    description:
      "Theory, apparatus, procedure, formulas and viva for ten lab experiments.",
    icon: "flask",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
  {
    id: "circuit",
    href: "/circuit",
    label: "Circuit Explainer",
    description:
      "Circuit diagrams, selectable components and interactive parameter analysis.",
    icon: "circuit",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
  {
    id: "calculator",
    href: "/calculator",
    label: "Electrical Calculator",
    description: "Solve electrical and electronics calculations with formulas.",
    icon: "calculator",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
  {
    id: "troubleshoot",
    href: "/troubleshoot",
    label: "Troubleshooting Assistant",
    description:
      "Ranked causes, guided checks and fixes for 24 common laboratory faults.",
    icon: "wrench",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
  {
    id: "viva",
    href: "/viva",
    label: "Viva Questions",
    description:
      "Browse the question bank or practise with experiment-specific quizzes.",
    icon: "viva",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
  {
    id: "report",
    href: "/report",
    label: "Lab Report Generator",
    description: "Organise experiment observations and reports.",
    icon: "report",
    status: "ready",
    section: "lab",
    onDashboard: true,
  },
];

export type NavGroup = {
  id: string;
  label: string;
  items: readonly Tool[];
};

/** Sidebar order: workspace first, then the lab tools. */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: TOOLS.filter((tool) => tool.section === "workspace" && tool.onNav !== false),
  },
  {
    id: "lab",
    label: "Lab tools",
    items: TOOLS.filter((tool) => tool.section === "lab" && tool.onNav !== false),
  },
];

/** Dashboard order, exactly as presented on the home page. */
export const DASHBOARD_TOOLS: readonly Tool[] = TOOLS.filter(
  (tool) => tool.onDashboard,
);

/** The tool that owns a path, used for the breadcrumb and the active row. */
export function toolForPath(pathname: string): Tool | undefined {
  return TOOLS.find((tool) =>
    tool.href === "/"
      ? pathname === "/"
      : pathname === tool.href || pathname.startsWith(`${tool.href}/`),
  );
}

export function isActive(tool: Tool, pathname: string): boolean {
  return tool.href === "/"
    ? pathname === "/"
    : pathname === tool.href || pathname.startsWith(`${tool.href}/`);
}
