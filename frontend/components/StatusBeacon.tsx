import clsx from 'clsx';
import { TrustStatus } from '@/types/api.types';

const STATUS_CONFIG: Record<TrustStatus, { color: string; label: string; pulse: boolean }> = {
  trusted: { color: 'bg-trust-trusted', label: 'Trusted', pulse: false },
  unverified: { color: 'bg-trust-unverified', label: 'Unverified', pulse: false },
  caution: { color: 'bg-trust-caution', label: 'Caution', pulse: true },
  malicious: { color: 'bg-trust-malicious', label: 'Malicious', pulse: true },
};

/**
 * A small colored dot + label representing a link's trust status.
 * Caution/malicious states pulse to draw the eye — this is the one
 * deliberate motion in the UI, reserved for things that actually warrant
 * attention rather than decorating everything.
 */
export function StatusBeacon({
  status,
  showLabel = true,
  size = 'md',
}: {
  status: TrustStatus;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}) {
  const config = STATUS_CONFIG[status];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={clsx(
          'rounded-full',
          config.color,
          config.pulse && 'beacon-pulse',
          size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5'
        )}
        aria-hidden="true"
      />
      {showLabel && (
        <span className={clsx('font-mono uppercase tracking-wide', size === 'md' ? 'text-xs' : 'text-[10px]')}>
          {config.label}
        </span>
      )}
    </span>
  );
}