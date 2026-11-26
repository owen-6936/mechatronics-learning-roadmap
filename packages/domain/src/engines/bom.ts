import type { CurriculumNode } from "../schemas/curriculum.js";
import type { HardwareAccessMode } from "../schemas/common.js";
import type { InventoryItem } from "../schemas/profile.js";

export interface HardwareReadiness {
  status: "bench_ready" | "virtual_sandbox";
  missingSkus: string[];
  ownedSkus: string[];
}

export function evaluateNodeHardwareReadiness(
  node: Pick<CurriculumNode, "requiresPhysicalHardware" | "requiredSkus">,
  inventory: InventoryItem[],
  hardwareAccessMode: HardwareAccessMode
): HardwareReadiness {
  const ownedSet = new Set(
    inventory.filter((item) => item.quantity > 0).map((item) => item.sku)
  );

  const ownedSkus: string[] = [];
  const missingSkus: string[] = [];

  for (const sku of node.requiredSkus) {
    if (ownedSet.has(sku)) {
      ownedSkus.push(sku);
    } else {
      missingSkus.push(sku);
    }
  }

  if (hardwareAccessMode === "virtual_only") {
    return {
      status: "virtual_sandbox",
      missingSkus,
      ownedSkus,
    };
  }

  if (!node.requiresPhysicalHardware || missingSkus.length === 0) {
    return {
      status: "bench_ready",
      missingSkus,
      ownedSkus,
    };
  }

  return {
    status: "virtual_sandbox",
    missingSkus,
    ownedSkus,
  };
}
