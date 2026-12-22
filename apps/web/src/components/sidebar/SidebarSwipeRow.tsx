import { T } from "gt-react";
import {
  AlarmClockOffIcon,
  ArchiveIcon,
  CheckIcon,
  ClockIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "~/lib/utils";
import { Menu, MenuTrigger } from "../ui/menu";

const ACTION_WIDTH = 58;
const actions = {
  settle: { Icon: CheckIcon, label: <T>Settle</T> },
  unsettle: { Icon: Undo2Icon, label: <T>Un-settle</T> },
  unsnooze: { Icon: AlarmClockOffIcon, label: <T>Wake</T> },
  // oxlint-disable-next-line t3code/no-untranslated-copy -- Shako build: English only
  archive: { Icon: ArchiveIcon, label: "Archive" },
  discard: { Icon: Trash2Icon, label: <T>Discard</T> },
};

type Action = keyof typeof actions;
type Swipe = {
  primary: Action;
  width: number;
  threshold: number;
  compact: boolean;
  distance: number;
  dragging: boolean;
  menuOpen?: boolean;
};

export function SidebarSwipeRow({
  primary,
  onPrimary,
  snoozeMenu,
  onPointerDown,
  children,
  className,
  style,
  ...props
}: ComponentProps<"li"> & {
  primary: Action | null;
  onPrimary: () => void;
  snoozeMenu?: ReactNode;
}) {
  const gesture = useRef<(Swipe & { x: number; y: number }) | null>(null);
  const [swipe, setSwipe] = useState<Swipe | null>(null);
  const menuOpen = swipe?.menuOpen === true;
  const tray = useRef<HTMLDivElement>(null);
  const width = ACTION_WIDTH * (snoozeMenu ? 2 : 1);
  const open = swipe !== null && !swipe.dragging;
  if (open && (swipe.primary !== primary || swipe.width !== width)) setSwipe(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- only the open row listens for presses outside it, including on the sheet backdrop
  useEffect(() => {
    const row = tray.current?.parentElement;
    if (!row || !open || menuOpen) return;
    const doc = row.ownerDocument;
    const dismiss = (event: Event) => {
      if (!event.composedPath().includes(row)) setSwipe(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSwipe(null);
    };
    doc.addEventListener("pointerdown", dismiss, true);
    doc.addEventListener("touchstart", dismiss, true);
    doc.addEventListener("keydown", escape, true);
    return () => {
      doc.removeEventListener("pointerdown", dismiss, true);
      doc.removeEventListener("touchstart", dismiss, true);
      doc.removeEventListener("keydown", escape, true);
    };
  }, [open, menuOpen]);

  const cancel = () => {
    gesture.current = null;
    setSwipe(null);
  };
  const commit = () => {
    cancel();
    onPrimary();
  };
  const armed = swipe !== null && swipe.distance >= swipe.threshold;
  const action = primary && actions[primary];
  const button =
    "flex h-full shrink-0 flex-col items-center justify-center gap-0.5 text-xs leading-3 font-medium active:opacity-70";
  const circle = cn(
    "flex items-center justify-center rounded-full",
    swipe?.compact ? "size-5" : "size-9",
  );

  return (
    <li
      {...props}
      data-swipe-row={primary ?? undefined}
      className={cn(
        className,
        primary && "touch-pan-y touch-pinch-zoom",
        swipe && "relative overflow-x-clip [&>[data-sidebar-row]]:translate-x-(--swipe-offset)",
        open && "motion-safe:[&>[data-sidebar-row]]:transition-transform",
      )}
      style={
        swipe ? ({ ...style, "--swipe-offset": `-${swipe.distance}px` } as CSSProperties) : style
      }
      onPointerDown={(event) => {
        if (!swipe || event.pointerType !== "touch") onPointerDown?.(event);
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        if (!primary || !touch || event.touches.length !== 1) return cancel();
        if ((event.target as Element).closest("button, a, input, [role=menu]")) return;
        const row = event.currentTarget.getBoundingClientRect();
        gesture.current = {
          x: touch.clientX,
          y: touch.clientY,
          primary,
          width,
          threshold: Math.max(width + 44, row.width * 0.58),
          compact: row.height < 54,
          distance: open ? width : 0,
          dragging: false,
        };
      }}
      onTouchMove={(event) => {
        const drag = gesture.current;
        if (!drag) return;
        const touch = event.touches[0];
        if (!touch || event.touches.length !== 1) return cancel();
        const dx = drag.x - touch.clientX;
        const dy = touch.clientY - drag.y;
        if (!drag.dragging) {
          if (Math.hypot(dx, dy) <= 10) return;
          if (Math.abs(dx) <= Math.abs(dy) || (dx < 0 && !drag.distance)) return cancel();
          drag.dragging = true;
        }
        setSwipe({ ...drag, distance: Math.max(0, drag.distance + dx) });
      }}
      onTouchCancel={() => {
        if (gesture.current) cancel();
      }}
      onTouchEnd={(event) => {
        const drag = gesture.current;
        if (!drag) return;
        gesture.current = null;
        if (!drag.dragging && !open) return;
        // A hold consumes its release before it bubbles here.
        const touch = event.changedTouches[0];
        if (event.defaultPrevented || event.touches.length || drag.primary !== primary || !touch)
          return cancel();
        event.preventDefault();
        if (!drag.dragging || Math.abs(drag.y - touch.clientY) >= Math.abs(drag.x - touch.clientX))
          return cancel();
        const distance = drag.distance + drag.x - touch.clientX;
        if (distance >= drag.threshold) return commit();
        setSwipe(
          distance >= drag.width * 0.42 ? { ...drag, distance: drag.width, dragging: false } : null,
        );
      }}
    >
      {children}
      {swipe && action ? (
        <div
          ref={tray}
          className="absolute inset-y-0 right-0 flex origin-right items-center justify-end"
          style={{
            width: Math.max(swipe.distance, swipe.width),
            scale: Math.min(1, swipe.distance / swipe.width),
          }}
          inert={!open}
        >
          <button
            type="button"
            className={cn(button, "grow")}
            style={{ minWidth: ACTION_WIDTH }}
            onClick={commit}
          >
            <span
              className={cn(
                circle,
                primary === "discard"
                  ? "bg-destructive text-white"
                  : "bg-primary text-primary-foreground",
                armed && "w-[90%]",
              )}
            >
              <action.Icon className="size-4" />
            </span>
            {action.label}
          </button>
          {snoozeMenu && !armed ? (
            <Menu
              open={menuOpen}
              onOpenChange={(next) => {
                setSwipe((current) => (next && current ? { ...current, menuOpen: true } : null));
              }}
            >
              <MenuTrigger
                render={<button type="button" className={button} style={{ width: ACTION_WIDTH }} />}
              >
                <span className={cn(circle, "bg-secondary text-secondary-foreground")}>
                  <ClockIcon className="size-4" />
                </span>
                {/* oxlint-disable-next-line t3code/no-untranslated-copy -- Shako build: English only */}
                Snooze
              </MenuTrigger>
              {menuOpen ? snoozeMenu : null}
            </Menu>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
