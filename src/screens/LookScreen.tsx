import { ScrollView, View } from 'react-native';
import { LookPicker } from '../components/LookPicker';
import { Button, Page, Title } from '../components/ui';

export function LookScreen({ onBack }: { onBack: () => void }) {
  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>
        <Title>Look</Title>
        <LookPicker />
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}
