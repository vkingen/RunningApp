import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

/** Hands a text file to another app: Drive, email, Strava… */
export async function shareText(name: string, content: string, mimeType: string, dialogTitle: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

/** Lets you choose a file and reads it. Null if you close the list without choosing. */
export async function pickText() {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'application/octet-stream', 'text/plain'] });
  return picked.canceled ? null : picked.result.text();
}

export function confirmDelete(title: string, message: string, label: string, onDelete: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: label, style: 'destructive', onPress: onDelete },
  ]);
}

export const showError = (title: string, message: string) => Alert.alert(title, message);
