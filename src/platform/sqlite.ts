export { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

/** On the phone the database is ready at once; the PC version has to load it first. */
export const storageReady = () => true;
export const prepareStorage = async () => {};
