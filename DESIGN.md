---
name: Corleon Engine
version: 1
colors:
  canvas: "#F7F7F5"
  surface: "#FFFFFF"
  ink: "#111827"
  muted: "#6B7280"
  border: "#E5E7EB"
  accent: "#7865DD"
  accent-strong: "#5F4BC4"
  success: "#138E70"
  warning: "#A96B16"
  danger: "#B54747"
  workspace-canvas: "#0C0E14"
  workspace-surface: "#12151E"
  workspace-ink: "#F4F4F8"
  workspace-muted: "#9298AA"
typography:
  body:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "1rem"
  display:
    fontFamily: "Manrope, Arial, sans-serif"
    weight: 800
  workspace:
    fontFamily: "DM Sans, Arial, sans-serif"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
  2xl: "32px"
radius:
  sm: "6px"
  md: "10px"
  lg: "13px"
  xl: "18px"
---

## Product character

Corleon Engine is a focused AI command center for business operations, intelligence, and workflow execution. The interface should feel calm, precise, trustworthy, and information-dense without becoming visually noisy.

## Theme boundaries

The application shell uses a warm near-white canvas with deep ink text. The Business OS has a scoped dark graphite workspace theme with lavender actions, green positive/approved states, and amber attention states. Do not force one theme globally across every route.

## Layout and hierarchy

- Establish one clear primary task per screen.
- Use consistent spacing and restrained borders to group related information.
- Reserve strong accent color for primary actions, active navigation, and meaningful state.
- Use tabular alignment for financial values; show customer-facing money in INR.
- Keep tables readable on narrow screens with intentional overflow or responsive summaries.

## Interaction and accessibility

- All controls must be keyboard reachable and have visible focus states.
- Never encode status by color alone; pair color with text or an accessible label.
- Respect `prefers-reduced-motion`; essential content must not depend on animation.
- Provide loading, empty, success, error, and disabled states.
- Keep destructive and financial actions explicit and approval-gated.

## Component rules

Prefer existing `@corleon/ui` primitives and local route patterns. Add dependencies only when materially useful and compatible with Next.js 16 / React 19 / pnpm. Third-party components must pass license, security, accessibility, performance, and maintenance review.
