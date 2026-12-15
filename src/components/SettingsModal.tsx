import { GitHubTokenSettings } from './GitHubTokenSettings';
import { Modal } from './Modal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTokenChanged?: () => void;
}

export function SettingsModal({ isOpen, onClose, onTokenChanged }: SettingsModalProps) {
  if (!isOpen) return null;
  return (
    <Modal title="Increase usage limit" onClose={onClose}>
      <GitHubTokenSettings onTokenChanged={onTokenChanged} />
    </Modal>
  );
}

export default SettingsModal;
