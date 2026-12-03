// #ai-dlc-gov
// Aviso al salir de la ficha con el token todavía a la vista (BR3.6).
import { interfaceCopy } from '../../format/interfaceCopy';
import type { ReactNode } from 'react';
import { Box as Box } from '../../ui/legacy-primitives';
import { Button as Button } from '../../ui/legacy-primitives';
import { Modal as Modal } from '../../ui/legacy-primitives';
import { SpaceBetween as SpaceBetween } from '../../ui/legacy-primitives';

export interface LeaveConfirmModalProps {
  visible: boolean;
  onQuedarse: () => void;
  onSalir: () => void;
}

export function LeaveConfirmModal({ visible, onQuedarse, onSalir }: LeaveConfirmModalProps): ReactNode {
  // Render only while visible so the page has a single confirmation dialog.
  if (!visible) return null;
  return (
    <Modal
      visible
      onDismiss={onQuedarse}
      closeAriaLabel="{interfaceCopy.leaveConfirmModalLabels.stay} and copy the token"
      header={interfaceCopy.leaveConfirmModalLabels.haveYouCopiedTheToken}
      data-testid="leave-confirm-modal"
      footer={
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button data-testid="leave-confirm-stay-button" onClick={onQuedarse}>
              {interfaceCopy.leaveConfirmModalLabels.stay}
            </Button>
            <Button data-testid="leave-confirm-leave-button" variant="primary" onClick={onSalir}>
              {interfaceCopy.leaveConfirmModalLabels.leave}
            </Button>
          </SpaceBetween>
        </Box>
      }
    >
      {interfaceCopy.leaveConfirmModalLabels.warning}
    </Modal>
  );
}
