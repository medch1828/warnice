import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { OutOfRangeNote } from '../components/ai';
import { TrendChart } from '../components/TrendChart';
import { Banner, Button, Card, Choices, Header, Screen, StatusChip } from '../components/ui';
import { api, type Prediction } from '../lib/api';
import { useInventory } from '../lib/inventory';
import { useReadings } from '../lib/readings';
import {
  formatSensor, parseSensors, PRESETS, SENSOR_KEYS, SENSOR_META,
  type SensorKey, type Sensors, type SensorText,
} from '../lib/sensors';
import { colors, fonts, radius, type } from '../lib/theme';

type Mode = 'manual' | 'progression';
type Errors = Partial<Record<SensorKey, string>>;
const STEP_MS = 600;

function SensorFields({ values, errors, onChange }: {
  values: SensorText; errors: Errors; onChange: (next: SensorText) => void;
}) {
  return (
    <View style={styles.fields}>
      {SENSOR_KEYS.map((key) => {
        const unit = SENSOR_META[key].unit;
        const label = unit ? `${key} (${unit})` : key;
        return (
          <View key={key} style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
              style={[styles.input, errors[key] && { borderColor: colors.dangerInk }]}
              value={values[key]}
              onChangeText={(text) => onChange({ ...values, [key]: text })}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel={label}
            />
            {errors[key] ? <Text style={[type.caption, { color: colors.dangerInk }]}>{errors[key]}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function Result({ result }: { result: Prediction }) {
  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={type.caption}>Remaining shelf life</Text>
          <Text style={type.title}>{result.rsl_human}</Text>
          <Text style={type.caption}>{Math.round(result.rsl_minutes)} minutes{result.mock ? ' · mock' : ''}</Text>
        </View>
        <StatusChip status={result.status} />
      </View>
      {result.probabilities ? (
        <Text style={type.caption}>
          {Object.entries(result.probabilities).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join('  ·  ')}
        </Text>
      ) : null}
      <OutOfRangeNote names={result.out_of_range} />
    </Card>
  );
}

export default function Simulate() {
  const { refresh } = useReadings();
  const { batch = '' } = useLocalSearchParams<{ batch?: string }>();
  const { data, refresh: refreshInventory } = useInventory();
  const target = data?.batches.find((b) => b.serial === batch);
  const [mode, setMode] = useState<Mode>('manual');
  const [error, setError] = useState<string | null>(null);

  // manual
  const [manual, setManual] = useState<SensorText>(PRESETS.Fresh);
  const [manualErrors, setManualErrors] = useState<Errors>({});
  const [result, setResult] = useState<Prediction | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  // progression
  const [start, setStart] = useState<SensorText>(PRESETS.Fresh);
  const [end, setEnd] = useState<SensorText>(PRESETS.Spoiled);
  const [startErrors, setStartErrors] = useState<Errors>({});
  const [endErrors, setEndErrors] = useState<Errors>({});
  const [steps, setSteps] = useState(12);
  const [record, setRecord] = useState(false);
  const [trace, setTrace] = useState<Prediction[]>([]);
  const [running, setRunning] = useState(false);
  const run = useRef(0); // changing this cancels the active run

  useEffect(() => () => { run.current += 1; }, []);

  const editManual = (next: SensorText) => {
    setManual(next);
    setResult(null);
    setSaved(false);
  };

  const submit = async (save: boolean) => {
    const { values, errors } = parseSensors(manual);
    setManualErrors(errors);
    if (!values) return;
    setBusy(true);
    setError(null);
    try {
      const next = !save
        ? await api.predict(values)
        : target
          ? (await api.addBatchReading(target.serial, values, 'manual')).reading!
          : await api.saveReading(values, 'manual');
      setResult(next);
      setSaved(save);
      if (save) await Promise.all([refresh(), refreshInventory()]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const runProgression = async () => {
    const from = parseSensors(start);
    const to = parseSensors(end);
    setStartErrors(from.errors);
    setEndErrors(to.errors);
    if (!from.values || !to.values) return;

    const id = ++run.current;
    setRunning(true);
    setTrace([]);
    setError(null);
    try {
      for (let step = 0; step < steps && run.current === id; step++) {
        const ratio = step / (steps - 1);
        const sample = {} as Sensors;
        for (const key of SENSOR_KEYS) {
          sample[key] = Math.round((from.values[key] + (to.values[key] - from.values[key]) * ratio) * 100) / 100;
        }
        const next = record ? await api.saveReading(sample, 'simulation') : await api.predict(sample);
        if (run.current !== id) break;
        setTrace((previous) => [...previous, next]);
        if (record) refresh();
        await new Promise((resolve) => setTimeout(resolve, STEP_MS));
      }
    } catch (e) {
      if (run.current === id) setError((e as Error).message);
    } finally {
      if (run.current === id) setRunning(false);
    }
  };

  const stop = () => {
    run.current += 1;
    setRunning(false);
  };

  const current = trace[trace.length - 1];

  return (
    // Opened from a batch it is a step of that batch; otherwise it is the Simulate tab.
    <Screen nav={batch ? undefined : 'simulate'}>
      <Header
        title={batch ? 'E-nose reading' : 'Test a sample'}
        subtitle={target
          ? `For ${target.name} · ${target.serial}`
          : 'Enter sensor values or simulate spoilage over time.'}
        back={batch ? '/' : undefined}
      />
      <Choices
        options={[{ value: 'manual', label: 'Manual input' }, { value: 'progression', label: 'Progression' }]}
        value={mode}
        onChange={setMode}
      />
      {error ? <Banner tone="Danger">{error}</Banner> : null}

      {mode === 'manual' ? (
        <>
          <Text style={styles.label}>Presets</Text>
          <Choices
            options={Object.keys(PRESETS).map((name) => ({ value: name, label: name }))}
            value={Object.entries(PRESETS).find(([, p]) => SENSOR_KEYS.every((k) => p[k] === manual[k]))?.[0] ?? null}
            onChange={(name) => editManual(PRESETS[name as keyof typeof PRESETS])}
          />
          <SensorFields values={manual} errors={manualErrors} onChange={editManual} />
          {result ? <Result result={result} /> : null}
          {saved ? <Banner tone="Info">{target ? `Saved. ${target.name} now uses this result.` : 'Saved to history.'}</Banner> : null}
          <Button label="Predict" onPress={() => submit(false)} disabled={busy} />
          <Button
            label={target ? 'Send reading to batch' : 'Predict and save reading'}
            variant="outline" onPress={() => submit(true)} disabled={busy}
          />
          {batch ? <Button label="Reading history" variant="text" onPress={() => router.push('/history')} /> : null}
        </>
      ) : (
        <>
          <Text style={type.section}>Start values</Text>
          <SensorFields values={start} errors={startErrors} onChange={setStart} />
          <Text style={type.section}>End values</Text>
          <SensorFields values={end} errors={endErrors} onChange={setEnd} />
          <Text style={styles.label}>Steps</Text>
          <Choices
            options={[6, 12, 24].map((n) => ({ value: n, label: String(n) }))}
            value={steps}
            onChange={(n) => { stop(); setTrace([]); setSteps(n); }}
          />
          <View style={styles.row}>
            <Text style={[type.body, styles.flex]}>Save simulated readings to history</Text>
            <Switch
              value={record}
              onValueChange={setRecord}
              disabled={running}
              trackColor={{ true: colors.primary }}
              accessibilityLabel="Save simulated readings to history"
            />
          </View>
          {running
            ? <Button label="Stop" variant="outline" onPress={stop} />
            : <Button label="Run simulation" onPress={runProgression} />}

          {current ? (
            <>
              <Text style={type.section}>Step {trace.length} of {steps}</Text>
              <Result result={current} />
              <Card>
                <Text style={type.cardTitle}>Remaining shelf life (min)</Text>
                <TrendChart
                  slots={steps}
                  format={(v) => `${Math.round(v)} min`}
                  points={trace.map((p) => ({ value: p.rsl_minutes, status: p.status }))}
                />
              </Card>
              <Card>
                {[...trace].reverse().map((p, i) => (
                  <View key={trace.length - i} style={styles.row}>
                    <Text style={[type.caption, styles.flex]}>
                      Step {trace.length - i} · {SENSOR_KEYS.map((k) => formatSensor(k, p.sensors[k])).join(' / ')}
                    </Text>
                    <StatusChip status={p.status} />
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  field: { flexGrow: 1, flexBasis: '45%', gap: 5 },
  label: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.label },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input,
    padding: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.text, minWidth: 0,
  },
});
