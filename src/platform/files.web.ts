/** PC version only: sharing becomes a download, and choosing a file uses the browser's file window. */
export async function shareText(name: string, content: string, mimeType: string, _dialogTitle: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: mimeType }));
  link.download = name;
  link.click();
}

export function pickFiles(accept: string, multiple: boolean, folder = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.webkitdirectory = folder;
    input.onchange = () => resolve([...(input.files ?? [])]);
    input.oncancel = () => resolve([]);
    input.click();
  });
}

export async function pickText() {
  const [file] = await pickFiles('.json,application/json', false);
  return file ? file.text() : null;
}

export function confirmDelete(title: string, message: string, _label: string, onDelete: () => void) {
  if (window.confirm(`${title}\n${message}`)) onDelete();
}

export const showError = (title: string, message: string) => window.alert(`${title}\n${message}`);
