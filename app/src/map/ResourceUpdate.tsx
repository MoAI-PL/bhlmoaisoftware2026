// Aktualizacja punktu przez osobę na miejscu: jedno dotknięcie zmienia stan albo zapas
// i odświeża „sprawdzone X min temu”. Dwie takie zmiany naraz dają ekran konfliktu (T14).
import { RESOURCE_STATUS_LABEL, type Resource, type ResourceStatus } from '@moai/shared';
import { Icon } from '../components/Icon';
import { getDeviceId, updateEntity } from '../db/local';

const STATUSES: ResourceStatus[] = ['available', 'limited', 'unavailable'];
const LEVELS = [0, 25, 50, 75, 100];

async function updateResource(id: string, fields: Partial<Resource>) {
  await updateEntity('resource', id, { ...fields, checkedAt: Date.now(), updatedBy: await getDeviceId() });
}

export function ResourceUpdate({ resource: r }: { resource: Resource }) {
  const save = (fields: Partial<Resource>) => updateResource(r.id, fields);

  return (
    <details className="res-update">
      <summary>Jestem na miejscu: zaktualizuj</summary>
      <div className="stack">
        <div className="row res-update__options" role="group" aria-label="Stan punktu">
          {STATUSES.map((s) => (
            <button key={s} type="button" className="btn" aria-pressed={r.status === s} onClick={() => save({ status: s })}>
              <Icon name={RESOURCE_STATUS_LABEL[s].icon} />
              {RESOURCE_STATUS_LABEL[s].label}
            </button>
          ))}
        </div>
        {r.level !== null && (
          <div className="row res-update__options" role="group" aria-label="Zapas">
            {LEVELS.map((level) => (
              <button key={level} type="button" className="btn" aria-pressed={r.level === level} onClick={() => save({ level })}>
                {level}%
              </button>
            ))}
          </div>
        )}
      </div>
    </details>
  );
}
