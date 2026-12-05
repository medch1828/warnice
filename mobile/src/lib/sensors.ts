import { icons } from './icons';

export const SENSOR_KEYS = ['Mq-135', 'Mq-136', 'Temperature', 'Humidity'] as const;
export type SensorKey = (typeof SENSOR_KEYS)[number];
export type Sensors = Record<SensorKey, number>;
export type SensorText = Record<SensorKey, string>;

/** Ranges mirror the backend validation. */
export const SENSOR_META: Record<SensorKey, { unit: string; min: number; max: number; icon: number; hint: string }> = {
  'Mq-135': { unit: '', min: 0.1, max: 10000, icon: icons.wind, hint: 'NH₃ / air quality' },
  'Mq-136': { unit: '', min: 0.1, max: 10000, icon: icons.wind, hint: 'H₂S gas' },
  Temperature: { unit: '°C', min: -50, max: 100, icon: icons.temperature, hint: 'Storage temperature' },
  Humidity: { unit: '%', min: 0, max: 100, icon: icons.waterdrop, hint: 'Relative humidity' },
};

/** Taken from the stretches of the training time series before and after spoilage (minute 626). */
export const PRESETS: Record<'Fresh' | 'Ageing' | 'Spoiled', SensorText> = {
  Fresh: { 'Mq-135': '10', 'Mq-136': '120', Temperature: '32', Humidity: '85' },
  Ageing: { 'Mq-135': '130', 'Mq-136': '190', Temperature: '32', Humidity: '75' },
  Spoiled: { 'Mq-135': '300', 'Mq-136': '300', Temperature: '31.5', Humidity: '70' },
};

export function parseSensors(text: SensorText): { values?: Sensors; errors: Partial<Record<SensorKey, string>> } {
  const values = {} as Sensors;
  const errors: Partial<Record<SensorKey, string>> = {};
  for (const key of SENSOR_KEYS) {
    const raw = text[key].trim().replace(',', '.');
    const value = Number(raw);
    const { min, max } = SENSOR_META[key];
    if (raw === '' || !Number.isFinite(value)) errors[key] = 'Enter a number.';
    else if (value < min || value > max) errors[key] = `Use a value from ${min} to ${max}.`;
    else values[key] = value;
  }
  return Object.keys(errors).length ? { errors } : { values, errors };
}

export function formatSensor(key: SensorKey, value: number): string {
  return `${Math.round(value * 10) / 10}${SENSOR_META[key].unit}`;
}
