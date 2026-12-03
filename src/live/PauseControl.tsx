// #ai-dlc-gov
// Un solo botón "Pausar" o "Reanudar" (BR8.2). Su estado se anuncia a lectores de pantalla en una región propia.
import { interfaceCopy } from '../format/interfaceCopy';
import type { ReactNode } from 'react';
import { WorkspaceIcon } from '../ui/WorkspaceIcon';

export interface PauseControlProps {
  pausado: boolean;
  onPausar: () => void;
  onReanudar: () => void;
}

export function PauseControl({ pausado, onPausar, onReanudar }: PauseControlProps): ReactNode {
  return (
    <div className="gov-pausa">
      <button
        type="button"
        className="btn tiny gov-pausa__control"
        data-testid="pause-control-button"
        onClick={pausado ? onReanudar : onPausar}
      >
        <WorkspaceIcon name={pausado ? 'play' : 'pause'} size={14} />
        {pausado ? interfaceCopy.activity.resume : interfaceCopy.activity.pause}
      </button>
      <span className="gov-solo-lectores" role="status" data-testid="pause-control-status">
        {pausado ? interfaceCopy.activity.activityPaused : interfaceCopy.activity.liveActivity}
      </span>
    </div>
  );
}
