import { useState } from "react";
import type { Dispatch, FormEvent } from "react";
import type { Wall } from "../types/api";
import type { EditorAction, EditorState } from "./useEditor";

const FIELD = "mt-1 w-full rounded-lg border border-sand bg-white px-2 py-1.5 text-sm text-ink";
const BUTTON = "rounded-lg border border-sand bg-white px-3 py-2 text-xs hover:border-terracotta";

export function RoomDetails({ state, dispatch }: { state: EditorState; dispatch: Dispatch<EditorAction> }) {
  const [error, setError] = useState<string | null>(null);
 
  function addWindow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null);
    const data = new FormData(event.currentTarget);
    const wall = String(data.get("wall")) as Wall;
    const offset_cm = Number(data.get("offset"));
    const width_cm = Number(data.get("width"));
    const extent = wall === "north" || wall === "south" ? state.room.width_cm : state.room.length_cm;
    if (offset_cm < 0 || width_cm <= 0 || offset_cm + width_cm > extent) { setError("The window must fit along its wall."); return; }
    dispatch({ type: "addWindow", window: { id: crypto.randomUUID(), wall, offset_cm, width_cm } });
  }
  return <details className="rounded-xl border border-sand bg-cream-100 p-3 text-xs text-ink/70">
    <summary className="cursor-pointer font-semibold uppercase tracking-widest">Windows</summary>
    <div className="mt-4 flex flex-col gap-5">
      {error && <p role="alert" className="text-terracotta-600">{error}</p>}
      <form onSubmit={addWindow} className="flex flex-col gap-2">
        <h3 className="font-semibold">Add window</h3>
        <label>Wall<select name="wall" className={FIELD}>{(["north", "south", "west", "east"] as const).map(wall => <option key={wall}>{wall}</option>)}</select></label>
        <div className="flex gap-2"><label className="min-w-0 flex-1">Offset (cm)<input name="offset" className={FIELD} type="number" required min={0} step="any" defaultValue={50} /></label><label className="min-w-0 flex-1">Width (cm)<input name="width" className={FIELD} type="number" required min={1} step="any" defaultValue={100} /></label></div>
        <button className={BUTTON}>Add window</button>
      </form>
      {state.room.windows.map(window => <div key={window.id} className="flex items-center justify-between gap-2"><span>{window.wall}: {window.width_cm} cm, offset {window.offset_cm} cm</span><button className="text-terracotta" onClick={() => dispatch({ type: "removeWindow", id: window.id })}>Remove</button></div>)}
         </div>
  </details>;
}
