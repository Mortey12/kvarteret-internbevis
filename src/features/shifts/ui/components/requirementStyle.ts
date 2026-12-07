export type RequirementState = "block" | "warn"

interface RequirementStyle {
    icon: string
    textClass: string
}

// block = stops the action, warn = allowed but worth knowing. The glyphs take the text
// colour, so the icon always matches the state.
const REQUIREMENT_STYLE: Record<RequirementState, RequirementStyle> = {
    warn: { icon: "⚠", textClass: "text-state-warning" },
    block: { icon: "✕", textClass: "text-state-danger" },
}

export const getRequirementStyle = (state: RequirementState): RequirementStyle =>
    REQUIREMENT_STYLE[state]
