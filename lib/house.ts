/**
 * Places in the explorable house. Shared by the HUD (the "Places" menu) and
 * the 3D world (where each one puts the visitor).
 */
export const places = [
  { id: "studio", label: "Studio" },
  { id: "living", label: "Living room" },
  { id: "kitchen", label: "Kitchen" },
  { id: "bedroom", label: "Bedroom" },
  { id: "bathroom", label: "Bathroom" },
  { id: "stairs", label: "Staircase" },
  { id: "lounge", label: "Upstairs lounge" },
  { id: "rooftop", label: "Rooftop" },
] as const;

export type PlaceId = (typeof places)[number]["id"];
