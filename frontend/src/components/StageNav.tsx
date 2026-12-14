import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';

export type Stage = 'request' | 'review' | 'questions' | 'brief' | 'share';

export interface StageEntry {
  id: Stage;
  label: string;
  status: string;
  count?: number;
  locked?: boolean;
  done?: boolean;
}

export interface NextStep {
  title: string;
  detail: string;
  action: string;
  stage: Stage;
}

interface Props {
  stages: StageEntry[];
  active: Stage;
  next: NextStep | null;
  onSelect: (stage: Stage) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startScrollLeft: number;
  moved: boolean;
}

export default function StageNav({ stages, active, next, onSelect }: Props) {
  const dragState = useRef<DragState | null>(null);
  const suppressClick = useRef(false);

  function handlePointerDown(event: ReactPointerEvent<HTMLOListElement>) {
    const list = event.currentTarget;

    // Leave touch input to the browser's native momentum scrolling.
    if (
      event.pointerType === 'touch' ||
      !event.isPrimary ||
      event.button !== 0 ||
      list.scrollWidth <= list.clientWidth
    ) {
      return;
    }

    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: list.scrollLeft,
      moved: false,
    };
    list.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLOListElement>) {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const delta = event.clientX - drag.startX;
    if (Math.abs(delta) > 5) {
      drag.moved = true;
      event.currentTarget.dataset.dragging = 'true';
    }

    if (drag.moved) {
      event.currentTarget.scrollLeft = drag.startScrollLeft - delta;
      event.preventDefault();
    }
  }

  function finishDrag(event: ReactPointerEvent<HTMLOListElement>) {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.moved) suppressClick.current = true;
    dragState.current = null;
    delete event.currentTarget.dataset.dragging;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function cancelDrag() {
    dragState.current = null;
  }

  function handleClickCapture(event: ReactMouseEvent<HTMLOListElement>) {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  }

  return (
    <aside className="stage-rail">
      <nav aria-label="Project stages">
        <p className="sr-only">Project stages</p>
        <ol
          className="stage-list"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={cancelDrag}
          onLostPointerCapture={cancelDrag}
          onClickCapture={handleClickCapture}
        >
          {stages.map((stage) => (
            <li key={stage.id} className={stage.done ? 'is-done' : ''}>
              <button
                type="button"
                className="stage-button"
                aria-current={active === stage.id ? 'step' : undefined}
                disabled={stage.locked}
                onClick={() => onSelect(stage.id)}
              >
                <span className="stage-node" aria-hidden="true" />
                <span className="stage-text">
                  <strong>{stage.label}</strong>
                  <small>{stage.status}</small>
                </span>
                {Boolean(stage.count) && <span className="stage-count">{stage.count}</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      {next && next.stage !== active && (
        <div className="next-step">
          <strong>{next.title}</strong>
          <p>{next.detail}</p>
          <button type="button" className="next-step-button" onClick={() => onSelect(next.stage)}>
            {next.action}
          </button>
        </div>
      )}
    </aside>
  );
}
