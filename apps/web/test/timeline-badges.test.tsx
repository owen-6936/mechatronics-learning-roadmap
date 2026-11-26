import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { GrowthTimelineChart } from "../src/components/dashboard/GrowthTimelineChart";
import { HardwareBadgesShelf } from "../src/components/dashboard/HardwareBadgesShelf";

describe("Milestone 7: GrowthTimelineChart & HardwareBadgesShelf", () => {
  it("renders multi-point growth timeline and toggles domain overlays", async () => {
    const user = userEvent.setup();
    render(
      <GrowthTimelineChart
        points={[
          {
            timestamp: "2026-11-20T12:00:00.000Z",
            cmi: 4.2,
            programming: 6.0,
            electrical: 5.5,
            mechanical: 1.0,
            math: 3.0,
            physics: 2.5,
          },
          {
            timestamp: "2026-11-26T12:00:00.000Z",
            cmi: 12.8,
            programming: 18.4,
            electrical: 15.2,
            mechanical: 6.0,
            math: 11.0,
            physics: 9.5,
          },
        ]}
      />
    );

    expect(
      screen.getByRole("img", { name: /CMI and Pillar Growth Timeline/i })
    ).toBeInTheDocument();
    expect(screen.getByText("12.8%")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Programming" }));
    expect(screen.getByText("18.4%")).toBeInTheDocument();
  });

  it("renders all 8 Hardware Badges with unlocked count and Boss links", () => {
    render(
      <MemoryRouter>
        <HardwareBadgesShelf
          earnedBadges={[
            {
              badgeId: "clean_solder_10",
              name: "Zero Cold Joints",
              earnedAt: "2026-11-26T12:00:00.000Z",
            },
          ]}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("1/8 Unlocked")).toBeInTheDocument();
    expect(screen.getByText("Zero Cold Joints")).toBeInTheDocument();
    expect(screen.getByText("Brownout Boss Slayer")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Brownout Boss Slayer/i })
    ).toHaveAttribute("href", "/node/node_p1_boss_brownout");
  });
});
