export const deleted: string[] = [];
export const Paths = { document: 'file:///app', cache: 'file:///cache' };
export class Directory {
  exists = true;
  uri: string;
  constructor(...parts: string[]) {
    this.uri = parts.join('/');
  }
  create() {}
}
export class File {
  exists = true;
  constructor(public uri: string) {}
  delete() {
    deleted.push(this.uri);
  }
}
