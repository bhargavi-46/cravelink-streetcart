import type { DishId } from "@/lib/types";

/** Simple hostel versions that need no stove. Everything else needs a kitchen, and we say so. */
export interface Hack { title: string; minutes: number; heat: "kettle" | "none"; items: string[]; steps: string[]; }
export const HACKS: Record<DishId, Hack> = {
  "paneer-bhurji": { title: "Bowl bhurji with pav", minutes: 9, heat: "kettle", items: ["paneer", "cream", "pav bhaji masala", "pav"], steps: ["Crumble the paneer into a steel bowl", "Cover with boiling water for 4 minutes, then drain", "Stir in the masala and a spoon of cream", "Scoop it up with pav"] },
  "maggi": { title: "Covered-bowl Maggi", minutes: 6, heat: "kettle", items: ["noodles", "butter", "cheese"], steps: ["Break the noodles into a steel bowl", "Add the tastemaker and boiling water, cover for 5 minutes", "Drain a little, stir in butter and cheese"] },
  "hakka-noodles": { title: "Bowl chilli noodles", minutes: 7, heat: "kettle", items: ["noodles", "soy sauce", "chilli sauce", "spring onion"], steps: ["Soak instant noodles in boiling water for 5 minutes, then drain well", "Toss with soy and chilli sauce", "Top with chopped spring onion"] },
  "ramen": { title: "Kettle ramen", minutes: 7, heat: "kettle", items: ["noodles", "soy sauce", "chilli sauce", "spring onion"], steps: ["Cover instant noodles with boiling water for 5 minutes", "Stir soy and chilli sauce into the broth", "Finish with spring onion"] },
  "poha": { title: "Soaked poha", minutes: 6, heat: "kettle", items: ["flattened rice", "onion", "peanuts", "lemon"], steps: ["Rinse the poha and drain it", "Steam it over a covered bowl of boiling water for 3 minutes", "Mix in onion, peanuts, salt and lemon"] },
  "oats": { title: "Honey banana oats", minutes: 4, heat: "kettle", items: ["oats", "milk", "banana", "honey"], steps: ["Cover the oats with boiling water for 3 minutes", "Stir in milk and honey", "Slice the banana on top"] },
  "hot-chocolate": { title: "Kettle hot chocolate", minutes: 3, heat: "kettle", items: ["drinking chocolate", "milk"], steps: ["Dissolve the chocolate in a splash of boiling water", "Top up with milk and stir"] },
  "coffee": { title: "Kettle coffee", minutes: 3, heat: "kettle", items: ["instant coffee", "milk", "sugar"], steps: ["Whisk coffee and sugar with a spoon of hot water until pale", "Pour in hot water and milk"] },
  "chai": { title: "Steeped chai", minutes: 6, heat: "kettle", items: ["tea leaves", "milk", "sugar", "ginger"], steps: ["Steep tea and crushed ginger in boiling water for 4 minutes", "Strain, then add warm milk and sugar"] },
  "chocolate-shake": { title: "Bottle chocolate shake", minutes: 4, heat: "none", items: ["milk", "chocolate ice cream", "drinking chocolate", "ice cubes"], steps: ["Mix the chocolate into a little milk until smooth", "Add everything to a lidded bottle", "Shake hard for a minute"] },
  "cold-coffee": { title: "Shaken cold coffee", minutes: 4, heat: "none", items: ["milk", "instant coffee", "sugar", "ice cubes"], steps: ["Shake coffee and sugar with a splash of water until frothy", "Add cold milk and ice, shake again"] },
  "mango-shake": { title: "No-blender mango shake", minutes: 3, heat: "none", items: ["mango pulp", "milk", "sugar", "ice cubes"], steps: ["Add everything to a lidded bottle", "Shake for a minute"] },
  "banana-shake": { title: "Mashed banana shake", minutes: 5, heat: "none", items: ["banana", "milk", "honey"], steps: ["Mash the banana until smooth", "Shake with cold milk and honey in a lidded bottle"] },
  "sandwich": { title: "Chutney sandwich", minutes: 5, heat: "none", items: ["bread", "cucumber", "tomato", "cheese", "green chutney"], steps: ["Spread chutney on the bread", "Layer cucumber, tomato and cheese", "Press and cut"] },
  "bhel-puri": { title: "Hostel bhel", minutes: 5, heat: "none", items: ["puffed rice", "farsan", "onion", "tomato", "tamarind chutney"], steps: ["Chop the onion and tomato", "Toss with puffed rice, farsan and chutney", "Eat it straight away"] },
  "salad": { title: "Bowl salad", minutes: 5, heat: "none", items: ["lettuce", "cucumber", "tomato", "lemon"], steps: ["Chop everything into a bowl", "Dress with lemon and salt"] },
  "lassi": { title: "Shaken lassi", minutes: 3, heat: "none", items: ["curd", "sugar", "ice cubes"], steps: ["Shake curd, sugar and a splash of water in a bottle", "Pour over ice"] },
  "lemonade": { title: "Mint nimbu pani", minutes: 3, heat: "none", items: ["lemon", "mint", "sugar", "ice cubes"], steps: ["Crush the mint with sugar and lemon", "Top up with cold water and ice"] },
};
