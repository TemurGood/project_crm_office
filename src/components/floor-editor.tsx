"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { deleteDesk, deleteZone, drawZone, placeDesk, shiftDesk, uploadPlan, type FloorFormState } from "@/actions/floor";
import { zoneKinds, type ZoneKind } from "@/lib/public-types";

type Desk = {
  id: string;
  label: string;
  computerLabel: string;
  x: number;
  y: number;
  employeeId: string | null;
  employeeName: string | null;
};

type Zone = {
  id: string;
  kind: ZoneKind;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Person = { id: string; fullName: string };

type Draft = { x: number; y: number; width: number; height: number };

const ZONE_CLASS: Record<ZoneKind, string> = {
  reception: "bg-amber-200/80",
  kitchen: "bg-orange-200/75",
  meeting: "bg-sky-200/80",
  restroom: "bg-stone-300/85",
  server: "bg-slate-300/85",
  lounge: "bg-emerald-200/75",
};

function pointFromEvent(event: React.PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;
  return {
    x: Math.round(Math.min(100, Math.max(0, x)) * 10) / 10,
    y: Math.round(Math.min(100, Math.max(0, y)) * 10) / 10,
  };
}

export function FloorEditor({
  hasImage,
  updatedAt,
  desks,
  zones,
  people,
  copy,
}: {
  hasImage: boolean;
  updatedAt: number;
  desks: Desk[];
  zones: Zone[];
  people: Person[];
  copy: {
    upload: string;
    uploading: string;
    fileError: string;
    place: string;
    draw: string;
    desk: string;
    computer: string;
    employee: string;
    nobody: string;
    save: string;
    saving: string;
    remove: string;
    clickHint: string;
    dragHint: string;
    generated: string;
    invalid: string;
    taken: string;
    forbidden: string;
    zones: Record<ZoneKind, string>;
  };
}) {
  const router = useRouter();
  const [tool, setTool] = useState<"desk" | "zone">("desk");
  const [kind, setKind] = useState<ZoneKind>("kitchen");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(desks[0]?.id ?? null);
  const [uploadState, uploadAction, uploadPending] = useActionState<FloorFormState, FormData>(uploadPlan, null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const draftRef = useRef<Draft | null>(null);
  const movedDesk = useRef<string | null>(null);
  const selected = desks.find((desk) => desk.id === selectedId) ?? null;
  const nextNumber = String(
    desks.reduce((max, desk) => Math.max(max, Number(desk.label) || 0), 0) + (pending ? 1 : 0),
  );

  function errorText(state: FloorFormState) {
    if (!state) return null;
    if (state.error === "file") return copy.fileError;
    if (state.error === "taken") return copy.taken;
    if (state.error === "forbidden") return copy.forbidden;
    return copy.invalid;
  }

  function onCanvasDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const point = pointFromEvent(event);
    if (tool === "desk") {
      setPending(point);
      setSelectedId(null);
      return;
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone should not block the rectangle.
    }
    dragStart.current = point;
    setDraft({ x: point.x, y: point.y, width: 0, height: 0 });
  }

  function onCanvasMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart.current || tool !== "zone") return;
    const point = pointFromEvent(event);
    const x = Math.min(dragStart.current.x, point.x);
    const y = Math.min(dragStart.current.y, point.y);
    const next = {
      x,
      y,
      width: Math.abs(point.x - dragStart.current.x),
      height: Math.abs(point.y - dragStart.current.y),
    };
    draftRef.current = next;
    setDraft(next);
  }

  async function onCanvasUp() {
    const zone = draftRef.current;
    dragStart.current = null;
    draftRef.current = null;
    setDraft(null);
    if (!zone || tool !== "zone" || zone.width < 4 || zone.height < 4) return;
    const data = new FormData();
    data.set("kind", kind);
    data.set("x", String(zone.x));
    data.set("y", String(zone.y));
    data.set("width", String(zone.width));
    data.set("height", String(zone.height));
    await drawZone(data);
    router.refresh();
  }

  async function onDeskUp(deskId: string, x: number, y: number) {
    if (movedDesk.current !== deskId) return;
    movedDesk.current = null;
    const data = new FormData();
    data.set("id", deskId);
    data.set("x", String(x));
    data.set("y", String(y));
    await shiftDesk(data);
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside className="space-y-4">
        <form action={uploadAction} className="rounded-[1.5rem] border border-line bg-card p-4">
          <label className="block text-sm text-ink/70">
            {copy.upload}
            <input
              name="image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              className="mt-2 block w-full text-sm"
            />
          </label>
          {errorText(uploadState) ? <p className="mt-2 text-sm text-persimmon">{errorText(uploadState)}</p> : null}
          <button
            type="submit"
            disabled={uploadPending}
            className="mt-3 rounded-full bg-moss-deep px-4 py-2 text-sm text-paper disabled:opacity-60"
          >
            {uploadPending ? copy.uploading : copy.save}
          </button>
        </form>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTool("desk")}
            className={`rounded-full px-3 py-1.5 text-sm ${tool === "desk" ? "bg-moss-deep text-paper" : "border border-line"}`}
          >
            {copy.place}
          </button>
          <button
            type="button"
            onClick={() => setTool("zone")}
            className={`rounded-full px-3 py-1.5 text-sm ${tool === "zone" ? "bg-moss-deep text-paper" : "border border-line"}`}
          >
            {copy.draw}
          </button>
        </div>

        {tool === "zone" ? (
          <>
            <label className="block text-sm">
              <span className="text-ink/70">{copy.draw}</span>
              <select
                value={kind}
                onChange={(event) => setKind(event.target.value as ZoneKind)}
                className="mt-2 w-full rounded-2xl border border-line bg-white px-3 py-2"
              >
                {zoneKinds.map((item) => (
                  <option key={item} value={item}>
                    {copy.zones[item]}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-sm text-ink/60">{copy.dragHint}</p>
          </>
        ) : (
          <p className="text-sm text-ink/60">{copy.clickHint}</p>
        )}

        {pending ? (
          <DeskForm
            key="new-desk"
            x={pending.x}
            y={pending.y}
            label={nextNumber}
            computer={`ПК-${nextNumber.padStart(2, "0")}`}
            employeeId=""
            people={people}
            copy={copy}
            onPlaced={() => setPending(null)}
          />
        ) : null}

        {selected && !pending ? (
          <DeskForm
            key={`${selected.id}-${selected.employeeId ?? ""}-${selected.label}`}
            id={selected.id}
            x={selected.x}
            y={selected.y}
            label={selected.label}
            computer={selected.computerLabel}
            employeeId={selected.employeeId ?? ""}
            people={people}
            copy={copy}
          />
        ) : null}
      </aside>

      <div>
        {hasImage ? null : <p className="mb-2 text-sm text-ink/60">{copy.generated}</p>}
        <div className="relative w-full overflow-hidden rounded-[1.75rem] border border-line bg-[#efe6d6]">
        {hasImage ? (
          // The plan image sets the box. Markers use the same box, in percent.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/office/image?v=${updatedAt}`}
            alt=""
            draggable={false}
            className="block w-full h-auto select-none"
          />
        ) : (
          <GeneratedPlan />
        )}
        <div
          aria-label="План"
          className="absolute inset-0 touch-none"
          onPointerDown={onCanvasDown}
          onPointerMove={onCanvasMove}
          onPointerUp={() => void onCanvasUp()}
        >
          {zones.map((zone) => (
            <div
              key={zone.id}
              className={`absolute rounded-xl border border-ink/15 ${ZONE_CLASS[zone.kind]} ${tool === "desk" ? "pointer-events-none" : ""}`}
              style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.width}%`, height: `${zone.height}%` }}
            >
              <span className="px-2 py-1 text-xs font-medium text-ink/80">{copy.zones[zone.kind]}</span>
              <form action={deleteZone} className={`${tool === "desk" ? "pointer-events-none" : "pointer-events-auto"} absolute top-1 right-1`}>
                <input type="hidden" name="id" value={zone.id} />
                <button type="submit" className="rounded-full bg-white/80 px-2 py-0.5 text-xs">
                  {copy.remove}
                </button>
              </form>
            </div>
          ))}
          {draft ? (
            <div
              className={`pointer-events-none absolute rounded-xl border border-dashed border-ink/40 ${ZONE_CLASS[kind]}`}
              style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.width}%`, height: `${draft.height}%` }}
            />
          ) : null}
          {desks.map((desk) => (
            <button
              key={desk.id}
              type="button"
              className={`absolute z-10 w-16 -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-white px-1 py-1 text-left shadow-sm ${
                selectedId === desk.id ? "border-persimmon" : "border-ink/20"
              } ${tool === "zone" ? "pointer-events-none" : ""}`}
              style={{ left: `${desk.x}%`, top: `${desk.y}%` }}
              onPointerDown={(event) => {
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                movedDesk.current = null;
                setSelectedId(desk.id);
                setPending(null);
              }}
              onPointerMove={(event) => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId) || tool !== "desk") return;
                const parent = event.currentTarget.parentElement;
                if (!parent) return;
                const rect = parent.getBoundingClientRect();
                const x = Math.round(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)) * 10) / 10;
                const y = Math.round(Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)) * 10) / 10;
                movedDesk.current = desk.id;
                event.currentTarget.style.left = `${x}%`;
                event.currentTarget.style.top = `${y}%`;
                event.currentTarget.dataset.x = String(x);
                event.currentTarget.dataset.y = String(y);
              }}
              onPointerUp={(event) => {
                const x = Number(event.currentTarget.dataset.x ?? desk.x);
                const y = Number(event.currentTarget.dataset.y ?? desk.y);
                void onDeskUp(desk.id, x, y);
              }}
            >
              <span className="block text-xs font-semibold">{desk.label}</span>
              <span className="block text-[10px] text-ink/60">{desk.computerLabel}</span>
            </button>
          ))}
          {pending ? (
            <span
              className="absolute z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-persimmon"
              style={{ left: `${pending.x}%`, top: `${pending.y}%` }}
            />
          ) : null}
        </div>
      </div>
      </div>
    </div>
  );
}

function DeskForm({
  id,
  x,
  y,
  label,
  computer,
  employeeId,
  people,
  copy,
  onPlaced,
}: {
  id?: string;
  x: number;
  y: number;
  label: string;
  computer: string;
  employeeId: string;
  people: Person[];
  onPlaced?: () => void;
  copy: {
    desk: string;
    computer: string;
    employee: string;
    nobody: string;
    save: string;
    saving: string;
    remove: string;
    invalid: string;
    taken: string;
    forbidden: string;
  };
}) {
  const [state, action, pending] = useActionState<FloorFormState, FormData>(async (prev, formData) => {
    const result = await placeDesk(prev, formData);
    if (!result?.error) onPlaced?.();
    return result;
  }, null);
  const message =
    state?.error === "taken"
      ? copy.taken
      : state?.error === "forbidden"
        ? copy.forbidden
        : state?.error
          ? copy.invalid
          : null;

  return (
    <form action={action} className="space-y-3 rounded-[1.5rem] border border-line bg-card p-4">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <input type="hidden" name="x" value={x} />
      <input type="hidden" name="y" value={y} />
      <label className="block text-sm">
        <span className="text-ink/70">{copy.desk}</span>
        <input name="label" required defaultValue={label} className="mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="text-ink/70">{copy.computer}</span>
        <input
          name="computer"
          required
          defaultValue={computer}
          className="mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="text-ink/70">{copy.employee}</span>
        <select
          name="employeeId"
          defaultValue={employeeId}
          className="mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2"
        >
          <option value="">{copy.nobody}</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.fullName}
            </option>
          ))}
        </select>
      </label>
      {message ? <p className="text-sm text-persimmon">{message}</p> : null}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="rounded-full bg-persimmon px-4 py-2 text-sm text-white">
          {pending ? copy.saving : copy.save}
        </button>
        {id ? (
          <button type="submit" formAction={deleteDesk} className="rounded-full px-3 py-2 text-sm text-ink/70">
            {copy.remove}
          </button>
        ) : null}
      </div>
    </form>
  );
}

function GeneratedPlan() {
  return (
    <svg viewBox="0 0 1000 640" className="block h-auto w-full" aria-hidden="true">
      <rect width="1000" height="640" fill="#f4ecdf" />
      <rect x="18" y="18" width="964" height="604" fill="none" stroke="#1c1915" strokeWidth="8" />
      <path d="M250 18 V622 M250 250 H982 M250 470 H760" fill="none" stroke="#1c1915" strokeWidth="4" />
    </svg>
  );
}
