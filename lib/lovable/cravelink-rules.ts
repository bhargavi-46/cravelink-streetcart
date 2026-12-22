export type HostelSetup = "no-stove" | "kettle" | "full-kitchen";

export type LocationPin = "362520" | "560034" | "500007";

/** Instamart kits deliver in Bengaluru (Koramangala) and Hyderabad (Habsiguda) in this demo. */
export function isInstamartLive(pin: LocationPin): boolean {
  return pin === "560034" || pin === "500007";
}

/** Table booking and buffet deals run through Dineout MCP only in Hyderabad (Habsiguda) for this demo. */
export function isDineoutLive(pin: LocationPin): boolean {
  return pin === "500007";
}

const DELIVERY_FEE_PER_SHOP = 45;
const LANE_FEE = 36;

/** One rider for every shop on a 400m lane, instead of one delivery fee per shop. */
export function getCartFees(shopCount: number) {
  const separateFees = DELIVERY_FEE_PER_SHOP * shopCount;
  const laneFee = shopCount > 1 ? LANE_FEE : shopCount === 1 ? DELIVERY_FEE_PER_SHOP : 0;
  return { separateFees, laneFee, savings: separateFees - laneFee };
}

export function getHostelKit(setup: HostelSetup) {
  if (setup === "no-stove") {
    return {
      title: "No-cook paneer wrap kit",
      cookware: "No cookware needed",
      ingredients: ["Ready-to-eat paneer", "Soft rotis", "Mint chutney", "Chilli crunch"],
      method:
        "Warm the roti in your hands, spread chutney, add paneer and chilli crunch, then roll.",
      swap: "A ready-to-eat kit replaces every stove-top step.",
    };
  }

  if (setup === "kettle") {
    return {
      title: "Kettle-only chilli noodle kit",
      cookware: "Electric kettle + lidded bowl",
      ingredients: ["Instant rice noodles", "Cheese spread", "Chilli oil", "Spring onion"],
      method:
        "Boil the kettle, cover noodles with hot water for 5 minutes, then fold in cheese spread and chilli oil.",
      swap: "Electric kettle replaces the saucepan; cheese spread replaces cooking cream.",
    };
  }

  return {
    title: "Creamy chilli noodle kit",
    cookware: "Saucepan + stovetop",
    ingredients: ["Fresh noodles", "Cooking cream", "Chilli-garlic sauce", "Paneer cubes"],
    method: "Simmer noodles and paneer in chilli-garlic sauce, then finish with cooking cream.",
    swap: "Full-kitchen recipe with a saucepan and cooking cream.",
  };
}

export function getStreetCartLedger() {
  return {
    subtotal: 498,
    separateFees: getCartFees(3).separateFees,
    separateTotal: 633,
    laneFee: getCartFees(3).laneFee,
    unifiedTotal: 534,
    savings: 99,
  };
}
