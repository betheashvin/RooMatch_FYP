import type { EditorPlacement, EditorState } from "./useEditor";
import type {
  LayoutAppearance,
  LayoutWrite,
  Room,
  SavedLayout,
} from "../types/api";

export function toSavedLayout(
  state: Pick<EditorState, "room" | "placements" | "budgetPkr">,
  name: string,
  appearance: LayoutAppearance,
): LayoutWrite {
  return {
    name,
    room_width_cm: state.room.width_cm,
    room_length_cm: state.room.length_cm,
    door_window_config: {
      room_id: state.room.id,
      height_cm: state.room.height_cm ?? null,
      doors: state.room.doors,
      windows: state.room.windows,
    },
    budget_pkr: state.budgetPkr,
    appearance,
    items: [
      ...state.placements.map((p) => ({
        item_id: p.instanceId,
        product_id: p.product.id,
        x_position_cm: p.footprint.center.x,
        y_position_cm: p.footprint.center.y,
        rotation_deg: Math.round(p.footprint.rotation_deg) % 360,

        label: null,
      })),
      ...state.room.fixed_items.map((p) => ({
        item_id: p.id,
        product_id: p.product_id ?? null,
        x_position_cm: p.footprint.center.x,
        y_position_cm: p.footprint.center.y,
        rotation_deg: Math.round(p.footprint.rotation_deg) % 360,

        label: p.label,
      })),
    ],
  };
}

export function fromSavedLayout(layout: SavedLayout): {
  room: Room;
  placements: EditorPlacement[];
} {
  const room: Room = {
    id: layout.door_window_config.room_id,
    name: layout.name,
    width_cm: layout.room_width_cm,
    length_cm: layout.room_length_cm,
    height_cm: layout.door_window_config.height_cm,
    doors: layout.door_window_config.doors,
    windows: layout.door_window_config.windows,
    fixed_items: [],
  };
  const placements: EditorPlacement[] = [];
  for (const item of layout.items) {
    const id = item.item_id!;
    const product = item.product;
    if (!product) throw new Error("Saved item dimensions are unavailable.");
    const footprint = {
      center: { x: item.x_position_cm, y: item.y_position_cm },
      width_cm: product.width_cm,
      depth_cm: product.depth_cm,
      rotation_deg: item.rotation_deg,
    };
    placements.push({
      instanceId: id,
      footprint,
      product,
    });
  }
  return { room, placements };
}
