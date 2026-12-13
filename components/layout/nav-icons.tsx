import {
  Activity,
  Calculator,
  CircuitBoard,
  FileText,
  FlaskConical,
  LayoutDashboard,
  MessageSquareQuote,
  Network,
  Sparkles,
  Timer,
  Waves,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

import type { NavIcon } from "@/lib/nav";

/**
 * The one place an icon name becomes a component, so the rail, the drawer and
 * the dashboard grid cannot drift apart.
 */
export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  assistant: Sparkles,
  flask: FlaskConical,
  circuit: CircuitBoard,
  calculator: Calculator,
  wrench: Wrench,
  viva: MessageSquareQuote,
  report: FileText,
};

/**
 * One icon per calculator, keyed by `CalculatorSpec.id`. The workbench renders
 * whatever the registry declares, so an unknown id falls back to the generic
 * calculator mark rather than breaking the picker.
 */
const CALCULATOR_ICONS: Record<string, LucideIcon> = {
  "ohms-law": Zap,
  "resistor-network": Network,
  "voltage-divider": CircuitBoard,
  "rc-timing": Timer,
  "capacitive-reactance": Waves,
  "inductive-reactance": Activity,
};

export function calculatorIcon(id: string): LucideIcon {
  return CALCULATOR_ICONS[id] ?? Calculator;
}
