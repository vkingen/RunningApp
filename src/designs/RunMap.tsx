import { View } from 'react-native';
import { RouteMap } from '../components/RouteMap';
import { Button, Page, Stat } from '../components/ui';
import { useLook } from '../theme';
import { banner, Small, type RunView } from './kit';

/** The live map during a run, the same in every design. */
export function RunMap({ run }: RunView) {
  const { colors } = useLook();
  const top = banner(run);
  const far = (run.tracker?.distanceM ?? 0) > 200;
  return (
    <Page>
      {top && (
        <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
          <Small bold size={20} lines={2}>{top.big}</Small>
          {top.small && <Small>{top.small}</Small>}
        </View>
      )}
      <View style={{ flexDirection: 'row', paddingBottom: 8 }}>
        <Stat value={run.distance} label="km" color={colors.ink} size={40} />
        <Stat value={run.time} label="Time" color={colors.ink} size={40} />
        <Stat value={run.stats[0].value} label="Pace /km" color={colors.ink} size={40} />
      </View>
      <RouteMap path={run.tracker?.path ?? []} follow={run.recorder.lastPoint} plan={run.plan?.line} />
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 8 }}>
        {!run.plan && far && <Button kind="outline" label={run.finding ? 'Finding the way…' : 'Guide me back to the start'} onPress={run.wayBack} />}
        {run.plan && <Button kind="outline" label="Stop directions" onPress={run.stopDirections} />}
        {run.stopped && <Button kind="outline" label="Resume directions" onPress={run.resumeDirections} />}
        <Button big label="Show numbers" onPress={run.toggleMap} />
      </View>
    </Page>
  );
}
