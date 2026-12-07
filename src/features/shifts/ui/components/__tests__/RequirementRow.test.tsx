import { render, screen } from "@testing-library/react-native"
import { RequirementRow } from "@/features/shifts/ui/components/RequirementRow"

describe("RequirementRow", () => {
    it("shows the text with the icon for its state", () => {
        render(<RequirementRow state="block" text="Noen andre har tatt plassen." />)
        expect(screen.getByText("✕")).toBeTruthy()
        expect(screen.getByText("Noen andre har tatt plassen.")).toBeTruthy()
    })
})
