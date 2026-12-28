import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { PlanMap } from '../components/PlanMap';
import { Button, Choices, Page, Stepper, Toggle } from '../components/ui';
import { deletePlan, getSetting, isOn, listPlans, savePlan, setSetting } from '../db';
import { lengths, type Place } from '../lib/geo';
import { formatDistance } from '../lib/format';
import type { Plan } from '../lib/plan';
import { clockwise, reversed } from '../lib/directions';
import { onMap, shapes, startNear, tidy, wordOutline } from '../lib/shapes';
import { likeness } from '../lib/fit';
import { chooseRoute, clearRoute, useNavigation } from '../navigation';
import { Location } from '../platform/location';
import { getRecorder, startGps, stopGps, useRecorder } from '../recorder';
import { adjustRoute, bestSpot, routeDrawing, routeLoop, routeRound, routeTo, searchPlaces, type Adjusting, type Asking, type Found, type Traced } from '../routing';
import { themed, useLook } from '../theme';

type Tab = 'to' | 'loop' | 'draw' | 'saved';
type Back = 'other' | 'same' | 'one';
type Shape = string; // a shape's id, 'word' or 'free'

const COPENHAGEN: Place = { lat: 55.6761, lon: 12.5683 };
/** Streets make a drawing about this much longer than its outline. */
const LONGER = 1.3;

export function RouteScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const { lastPoint } = useRecorder();
  const { plan: chosen } = useNavigation();
  const here: Place | null = lastPoint && { lat: lastPoint.lat, lon: lastPoint.lon };
  const [start] = useState<Place>(here ?? COPENHAGEN);
  const [tab, setTab] = useState<Tab>('loop');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [fit, setFit] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(listPlans);

  const [text, setText] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [target, setTarget] = useState<{ place: Place; name: string } | null>(null);
  const [back, setBack] = useState<Back>('other');
  const [km, setKm] = useState(5);

  const [shape, setShape] = useState<Shape>('heart');
  const [word, setWord] = useState('');
  const [turned, setTurned] = useState(0);
  const [centre, setCentre] = useState<Place>(start);
  const [freehand, setFreehand] = useState<Place[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [looks, setLooks] = useState<number | null>(null);
  /** The drawing as it was when streets were found for it; it stays put while you move the map. */
  const [pinned, setPinned] = useState<Place[] | null>(null);
  /** Taps on the map change the route, one road at a time. `before` is what Undo goes back to. */
  const [adjusting, setAdjusting] = useState<{ roads: Adjusting; before: Plan[]; did: string | null } | null>(null);
  // An answer that arrives after you've moved on to something else is ignored.
  const question = useRef(0);

  useEffect(() => {
    Location.getForegroundPermissions().then((p) => p.granted && startGps());
    return () => {
      if (getRecorder().status === 'idle') stopGps();
    };
  }, []);

  // The first position moves the map to you, unless you're already looking at a route.
  const wasHere = useRef(here !== null);
  useEffect(() => {
    if (!here || wasHere.current) return;
    wasHere.current = true;
    if (!plan) setFit([here]);
  }, [here === null]);

  const outline =
    tab !== 'draw'
      ? []
      : (pinned ??
        (shape === 'free'
          ? freehand
          : onMap(shape === 'word' ? wordOutline(word) : shapes.find((s) => s.id === shape)!.outline, centre, (km * 1000) / LONGER, turned)));

  // Show the whole drawing when it changes. Moving the map leaves the zoom alone.
  useEffect(() => {
    if (tab === 'draw' && shape !== 'free' && !plan && outline.length > 1) setFit(outline);
  }, [tab, shape, word, km, turned, plan === null]);

  const forget = () => {
    question.current++;
    setPlan(null);
    setAdjusting(null);
    setPinned(null);
    setLooks(null);
    setMessage(null);
    setBusy(null);
  };

  const find = async (label: string, task: (asking: Asking) => Promise<Plan>) => {
    forget();
    const mine = question.current;
    const current = () => question.current === mine;
    setBusy(label);
    try {
      const next = await task({ wanted: current, say: (text) => current() && setBusy(text) });
      if (!current()) return;
      setPlan(next);
      setFit(next.line);
    } catch (e) {
      if (current()) setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      if (current()) setBusy(null);
    }
  };
  const wishes = () => ({ lit: isOn('lit') });
  const from = () => {
    if (!here) throw new Error('Your position isn’t known yet. Wait for GPS and try again.');
    return here;
  };

  const go = (next: { place: Place; name: string }, how = back) => {
    Keyboard.dismiss();
    setTarget(next);
    setFound([]);
    setText('');
    find('Finding a route…', async (asking) =>
      how === 'other'
        ? routeRound(from(), next.place, next.name, isOn('lit'), asking)
        : routeTo(from(), next.place, next.name, how === 'same', wishes()),
    );
  };
  const search = async () => {
    if (!text.trim()) return;
    forget();
    setBusy('Searching…');
    try {
      const results = await searchPlaces(text.trim(), here);
      setFound(results);
      if (!results.length) setMessage('Nothing found. Try a street and a city, or tap the map.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  const loop = () => find('Finding a loop…', async (asking) => {
      const found = await routeLoop(from(), km, isOn('lit'), asking);
      return clockwise(found.line) === (getSetting('clockwise') !== '0') ? found : (reversed(found) ?? found);
    });
  /** The same streets the other way round */
  const turnRound = () => {
    const other = plan && reversed(plan);
    if (!other) return;
    setPlan(other);
    if (tab === 'loop') setSetting('clockwise', clockwise(other.line) ? '1' : '0');
  };

  const name = shape === 'word' ? word.toUpperCase() : shape === 'free' ? 'My drawing' : shapes.find((s) => s.id === shape)!.name;
  const drawn = (line: Place[]) => (here ? startNear(line, here) : line);
  const show = (result: Traced, asking: Asking) => {
    if (asking.wanted()) {
      setPinned(result.drawing);
      setLooks(result.likeness);
    }
    return result.plan;
  };
  const trace = () => find('Following your drawing…', async (asking) => show(await routeDrawing(drawn(outline), name, asking), asking));
  /** Streets differ from block to block, so moving or turning the drawing a little can help a lot. */
  const improve = () => {
    const line = drawn(outline);
    find('Trying other spots…', async (asking) => show(await bestSpot(line, name, asking), asking));
  };

  const adjust = async () => {
    if (!plan) return;
    const mine = ++question.current;
    const current = () => question.current === mine;
    setMessage(null);
    setBusy('Getting the streets…');
    try {
      const roads = await adjustRoute(plan, { wanted: current, say: (text) => current() && setBusy(text) });
      if (current()) setAdjusting({ roads, before: [], did: null });
    } catch (e) {
      if (current()) setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      if (current()) setBusy(null);
    }
  };
  const change = (next: Plan) => {
    setPlan(next);
    if (pinned) setLooks(likeness(pinned, next.line));
  };
  const tapRoad = (place: Place) => {
    if (!adjusting || !plan) return;
    const result = adjusting.roads.tap(plan, place);
    if (result === null) return setAdjusting({ ...adjusting, did: 'No road there. Zoom in and tap right on it.' });
    if (typeof result === 'string') return setAdjusting({ ...adjusting, did: result });
    setAdjusting({ ...adjusting, before: [...adjusting.before, plan], did: result.did });
    change(result.plan);
  };
  const undo = () => {
    if (!adjusting?.before.length) return;
    change(adjusting.before[adjusting.before.length - 1]);
    setAdjusting({ ...adjusting, before: adjusting.before.slice(0, -1), did: 'Undone.' });
  };

  const ready = tab === 'draw' && (shape === 'word' ? outline.length > 1 : shape === 'free' ? freehand.length > 1 && !drawing : true);
  const pins = plan ? [plan.line[0], plan.line[plan.line.length - 1]] : target && tab === 'to' ? [target.place] : [];

  return (
    <Page>
      <PlanMap
        centre={start}
        line={plan?.line ?? []}
        arrows={plan !== null && plan.kind !== 'to'}
        outline={outline}
        pins={pins}
        here={here}
        fit={fit}
        drawing={drawing}
        onTap={(place) => adjusting ? tapRoad(place) : tab === 'to' && !busy && go({ place, name: 'Spot on the map' })}
        onMove={([w, s, e, n]) => setCentre({ lat: (s + n) / 2, lon: (w + e) / 2 })}
        onDraw={(line, done) => {
          setFreehand(done ? tidy(line, 30) : line);
          if (done) setDrawing(false);
        }}
      />
      <View style={styles.where}>
        <Text style={[styles.soft, { flex: 1 }]}>{here ? 'The dot with a ring is you' : 'Looking for your position…'}</Text>
        {here && !drawing && <Button kind="text" label="Show me" onPress={() => setFit([here])} />}
      </View>
      <ScrollView style={{ flexGrow: 0, maxHeight: 380 }} contentContainerStyle={styles.panel} keyboardShouldPersistTaps="handled">
        {!drawing && !adjusting && (
          <Choices
            value={tab}
            options={[
              { id: 'loop', name: 'Loop' },
              { id: 'to', name: 'Go to' },
              { id: 'draw', name: 'Draw' },
              { id: 'saved', name: 'Saved' },
            ]}
            onChoose={(next) => {
              forget();
              setTarget(null);
              setTab(next);
            }}
          />
        )}

        {chosen && !plan && !drawing && !busy && (
          <View style={styles.savedRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.soft}>Your route now</Text>
              <Text numberOfLines={1} style={styles.bold}>{chosen.name}, {formatDistance(chosen.lengthM)} km</Text>
            </View>
            <Button kind="text" label="Remove" onPress={clearRoute} />
          </View>
        )}

        {tab === 'to' && !plan && (
          <>
            <TextInput
              accessibilityLabel="Search for a place"
              value={text}
              onChangeText={setText}
              onSubmitEditing={search}
              returnKeyType="search"
              placeholder="Address or place, or tap the map"
              placeholderTextColor={colors.soft}
              style={styles.input}
            />
            {found.map((f, i) => (
              <Pressable key={i} accessibilityRole="button" onPress={() => go(f)} style={({ pressed }) => [styles.found, pressed && { opacity: 0.6 }]}>
                <Text numberOfLines={1} style={styles.bold}>{f.name}</Text>
                <Text numberOfLines={1} style={styles.soft}>{f.about}</Text>
              </Pressable>
            ))}
          </>
        )}
        {tab === 'to' && target && !adjusting && (
          <Choices
            value={back}
            options={[
              { id: 'other', name: 'Another way back' },
              { id: 'same', name: 'Same way back' },
              { id: 'one', name: 'One way' },
            ]}
            onChoose={(id) => {
              setBack(id);
              go(target, id);
            }}
          />
        )}

        {!adjusting && (tab === 'loop' || (tab === 'draw' && !drawing && shape !== 'free')) && (
          <Stepper
            text={`${km} km`}
            name="distance"
            onChange={(by) => {
              forget();
              setKm(Math.min(tab === 'loop' ? 21 : 25, Math.max(1, km + by)));
            }}
          />
        )}

        {tab === 'draw' && !drawing && !plan && (
          <>
            <Choices
              value={shape}
              options={[...shapes, { id: 'word', name: 'Word' }, { id: 'free', name: 'By finger' }]}
              onChoose={(id) => {
                forget();
                setShape(id);
              }}
            />
            {shape === 'word' && (
              <TextInput
                accessibilityLabel="Word to draw"
                value={word}
                onChangeText={(w) => {
                  forget();
                  setWord(w);
                }}
                placeholder="Up to 5 letters"
                placeholderTextColor={colors.soft}
                autoCapitalize="characters"
                maxLength={5}
                style={styles.input}
              />
            )}
            <Text style={styles.soft}>
              {shape === 'free'
                ? 'Move the map to where you want to run, then draw in one stroke.'
                : 'Move the map to place it, or let the app find a good spot nearby. Bigger drawings are easier to recognise.'}
            </Text>
          </>
        )}
        {drawing && <Text style={styles.bold}>Draw with your finger on the map</Text>}

        {tab === 'saved' && !plan && (
          <>
            {saved.length === 0 && <Text style={styles.soft}>Routes you save show up here. You can also save the route of a run you’ve done.</Text>}
            {saved.map(({ id, plan: p }) => (
              <View key={id} style={styles.savedRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setPlan(p);
                    setFit(p.line);
                  }}
                  style={{ flex: 1 }}
                >
                  <Text numberOfLines={1} style={styles.bold}>{p.name}</Text>
                  <Text style={styles.soft}>{formatDistance(p.lengthM)} km</Text>
                </Pressable>
                <Button
                  kind="text"
                  label="Delete"
                  color={colors.danger}
                  onPress={() => {
                    deletePlan(id);
                    setSaved(listPlans());
                  }}
                />
              </View>
            ))}
          </>
        )}

        {busy && <Text accessibilityLiveRegion="polite" style={styles.bold}>{busy}</Text>}
        {message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        {plan && !busy && (
          <View>
            <Text style={styles.result}>{formatDistance(plan.lengthM)} km</Text>
            <Text style={styles.soft}>
              {plan.name}
              {looks !== null ? `. Follows your drawing ${looks}%.` : ''}
              {tab === 'draw' && here && lengths([here, plan.line[0]])[1] > 100
                ? ` Starts ${formatDistance(lengths([here, plan.line[0]])[1])} km from you.`
                : ''}
            </Text>
          </View>
        )}
        {adjusting && plan && (
          <>
            <Text style={styles.bold}>{adjusting.did ?? 'Tap a road to run along it. Tap a road on the route to go round it.'}</Text>
            <Text style={styles.soft}>Zoom in to hit the right road.</Text>
          </>
        )}
        {plan && !busy && !adjusting && tab !== 'to' && tab !== 'saved' && plan.names && <Text style={styles.soft}>The arrows show which way round you run.</Text>}
        {(tab === 'loop' || tab === 'to') && !plan && !busy && (
          <Toggle setting="lit" label="Stay on streets" about="Avoids paths through parks and along water, which are often unlit." />
        )}
      </ScrollView>

      {adjusting ? (
        <View style={styles.actions}>
          <View style={styles.pair}>
            <View style={{ flex: 1 }}>{adjusting.before.length > 0 && <Button kind="outline" label="Undo" onPress={undo} />}</View>
            <View style={{ flex: 1 }}>
              <Button label="Done" onPress={() => setAdjusting(null)} />
            </View>
          </View>
        </View>
      ) : (
      <View style={styles.actions}>
        {plan && !busy && (
          <Button
            label="Use this route"
            onPress={() => {
              chooseRoute(plan);
              onBack();
            }}
          />
        )}
        {tab === 'loop' && !busy && !plan && <Button label="Find a loop" onPress={loop} />}
        {plan && !busy && tab !== 'draw' && plan.names && (
          <View style={styles.pair}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Reverse" onPress={turnRound} />
            </View>
            {tab === 'loop' && (
              <View style={{ flex: 1 }}>
                <Button kind="outline" label="New loop" onPress={loop} />
              </View>
            )}
          </View>
        )}
        {plan && !busy && plan.names && <Button kind="outline" label="Adjust roads" onPress={adjust} />}
        {tab === 'draw' && !busy && !plan && ready && <Button label="Find the streets" onPress={trace} />}
        {tab === 'draw' && !busy && !plan && ready && <Button kind="outline" label="Find a good spot" onPress={improve} />}
        {tab === 'draw' && !busy && !plan && shape === 'free' && !drawing && (
          <Button
            kind={ready ? 'outline' : 'solid'}
            label={ready ? 'Draw again' : 'Start drawing'}
            onPress={() => {
              forget();
              setFreehand([]);
              setDrawing(true);
            }}
          />
        )}
        {tab === 'draw' && !busy && plan && (
          <View style={styles.pair}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Good spot" onPress={improve} />
            </View>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Change it" onPress={forget} />
            </View>
          </View>
        )}
        {tab === 'draw' && !busy && !plan && !drawing && shape !== 'free' && (
          <Button kind="text" label="Turn the drawing" onPress={() => setTurned((turned + 30) % 360)} />
        )}
        <View style={styles.pair}>
          <View style={{ flex: 1 }}>
            <Button
              kind="text"
              label={busy || drawing ? 'Cancel' : 'Back'}
              onPress={() => {
                if (busy && plan) {
                  // Only the adjusting was still loading. The route stays.
                  question.current++;
                  setBusy(null);
                } else if (busy) forget();
                else if (drawing) setDrawing(false);
                else onBack();
              }}
            />
          </View>
          {plan && !busy && !saved.some((s) => s.plan === plan) && (
            <View style={{ flex: 1 }}>
              <Button
                kind="text"
                label="Save route"
                onPress={() => {
                  const id = savePlan(plan);
                  setSaved([{ id, plan }, ...saved]);
                  setMessage('Saved.');
                }}
              />
            </View>
          )}
        </View>
      </View>
      )}
    </Page>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  where: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 48 },
  panel: { padding: 20, paddingTop: 4, paddingBottom: 8, gap: 14 },
  actions: { paddingHorizontal: 20, paddingTop: 4, gap: 8 },
  pair: { flexDirection: 'row', gap: 10 },
  input: {
    fontFamily: fonts.text, fontSize: 17, color: colors.ink, backgroundColor: colors.field,
    borderRadius: Math.min(radius, 24), paddingHorizontal: 18, minHeight: 48,
  },
  found: { paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 6 },
  bold: { fontFamily: fonts.textBold, fontSize: 17, lineHeight: 24, color: colors.ink },
  soft: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: colors.soft },
  message: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22, color: colors.ink, backgroundColor: colors.field, borderRadius: 12, padding: 12 },
  result: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 40 * fonts.scale, color: colors.accent },
}));
