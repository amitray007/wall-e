import { Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface ModalSkeletonProps {
  /** What is loading: on a phone, a sheet arrives over the page and the viewer fills the screen. */
  kind: 'sheet' | 'viewer';
}

export function ModalSkeleton({ kind }: ModalSkeletonProps) {
  return (
    <div className={cn('fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm phone:backdrop-blur-none', kind === 'sheet' ? 'phone:bg-black/60' : 'phone:bg-[#070708]')}>
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-white" />
        <p className="mt-2 text-white/70 text-sm">Loading...</p>
      </div>
    </div>
  );
}
