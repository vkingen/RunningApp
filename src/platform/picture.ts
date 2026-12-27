import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type Svg from 'react-native-svg';

/** Turns a drawing into a picture and opens Android's share list. */
export async function sharePicture(drawing: Svg, name: string) {
  const data = await new Promise<string>((done) => drawing.toDataURL(done, { width: 1080, height: 1350 }));
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(data, { encoding: 'base64' });
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Share run' });
}
