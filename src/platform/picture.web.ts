import type Svg from 'react-native-svg';

/** PC version only: the picture becomes a download. */
export async function sharePicture(drawing: Svg, name: string) {
  const shown = (drawing as unknown as { elementRef: { current: SVGSVGElement } }).elementRef.current;
  const copy = shown.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '1080');
  copy.setAttribute('height', '1350');
  // A picture can't see the page's fonts, so it takes the ones it uses along.
  const used = new Set([...copy.querySelectorAll('text')].map((t) => t.getAttribute('font-family') ?? t.style.fontFamily));
  const fonts = [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule)
    .filter((rule) => used.has(rule.style.getPropertyValue('font-family').replaceAll('"', '')));
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = fonts.map((rule) => rule.cssText).join('\n');
  copy.prepend(style);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = name;
  link.click();
}
