import { statusStyle } from '../lib/theme';
import { Banner } from './ui';

export const SEVERITY = { Critical: statusStyle.Spoiled, Warning: statusStyle.Warning, Normal: statusStyle.Fresh };

/** The models only saw about 29–33 °C, so fridge readings are extrapolation. */
export function OutOfRangeNote({ names }: { names?: string[] }) {
  if (!names?.length) return null;
  return (
    <Banner tone="Warning">
      {`Low reliability: ${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} outside the data the model was trained on.`}
    </Banner>
  );
}
