import { ArrowRight } from 'lucide-react';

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

export default function StageNav({ stages, active, next, onSelect }: Props) {
  return (
    <aside className="stage-rail">
      <nav aria-label="Project stages">
        <p className="stage-title">Project stages</p>
        <ol className="stage-list">
          {stages.map((stage, index) => (
            <li key={stage.id} className={stage.done ? 'is-done' : ''}>
              <button
                type="button"
                className="stage-button"
                aria-current={active === stage.id ? 'step' : undefined}
                disabled={stage.locked}
                onClick={() => onSelect(stage.id)}
              >
                <span className="stage-number">{index + 1}</span>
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
          <span>Next step</span>
          <strong>{next.title}</strong>
          <p>{next.detail}</p>
          <button type="button" className="next-step-button" onClick={() => onSelect(next.stage)}>
            {next.action} <ArrowRight size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}
