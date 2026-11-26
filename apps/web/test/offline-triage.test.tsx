import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  cacheProfile,
  enqueueSyncEvent,
  flushSyncQueue,
  getCachedProfile,
  getPendingSyncCount,
} from "../src/offline/syncManager";
import { resetOfflineDbForTests } from "../src/offline/db";
import { TriageAssistantModal } from "../src/components/triage/TriageAssistantModal";
import { aiApi } from "../src/api/client";
import type { Profile } from "@mechatronics/domain";

describe("Milestone 4: Offline IndexedDB Sync & Socratic Triage Modal", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetOfflineDbForTests();
  });

  it("caches profile and queues/flushes offline sync events cleanly via IndexedDB", async () => {
    const fakeProfile = {
      _id: "solo_profile",
      displayName: "Owen",
    } as unknown as Profile;

    await cacheProfile(fakeProfile);
    const loaded = await getCachedProfile();
    expect(loaded?.displayName).toBe("Owen");

    await enqueueSyncEvent({
      clientEventId: "11111111-1111-4111-8111-111111111111",
      type: "review_submission",
      nodeId: "node_p0_multimeter",
      rating: 3,
      occurredAt: "2026-11-26T22:00:00.000Z",
    });
    await enqueueSyncEvent({
      clientEventId: "22222222-2222-4222-8222-222222222222",
      type: "note_update",
      nodeId: "node_p1_mosfet_switching",
      notes: "Offline bench note",
      occurredAt: "2026-11-26T22:05:00.000Z",
    });

    expect(await getPendingSyncCount()).toBe(2);

    const sender = vi.fn().mockResolvedValue({
      processed: 2,
      deduplicated: 0,
      errors: [],
    });

    const flushRes = await flushSyncQueue(sender);
    expect(sender).toHaveBeenCalledTimes(1);
    expect(flushRes.syncedCount).toBe(2);
    expect(flushRes.remainingCount).toBe(0);
    expect(await getPendingSyncCount()).toBe(0);
  });

  it("runs Socratic 4-step Triage Assistant and renders suspected layer + diagnostic question", async () => {
    const triageSpy = vi.spyOn(aiApi, "triage").mockResolvedValue({
      suspectedLayer: "power",
      nextQuestion:
        "Does the 3.3V regulator stay above 3.15V when the 12V fan activates?",
      suggestedCheck: "Probe 3V3-to-GND during load switching.",
      provider: "deterministic",
    });

    const user = userEvent.setup();
    render(
      <TriageAssistantModal
        open={true}
        onClose={vi.fn()}
        nodeId="node_p1_mosfet_switching"
        nodeTitle="High-Current MOSFET Switching"
      />
    );

    await user.click(screen.getByLabelText(/1\. Common Ground Check/i));
    await user.type(
      screen.getByPlaceholderText(/Describe what happens/i),
      "ESP32-S3 resets when fan spins up"
    );
    await user.click(
      screen.getByRole("button", { name: /Ask Socratic Coach/i })
    );

    await waitFor(() => expect(triageSpy).toHaveBeenCalled());
    expect(await screen.findByText(/Suspected Layer: power/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Does the 3\.3V regulator stay above 3\.15V/i)
    ).toBeInTheDocument();
  });
});
