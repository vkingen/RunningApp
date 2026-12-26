export const spoken: string[] = [];
export let finishSpeaking = () => {};
export const speak = (text: string, options: { onDone?: () => void } = {}) => {
  spoken.push(text);
  finishSpeaking = options.onDone ?? (() => {});
};
