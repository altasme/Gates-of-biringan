import fieldTestJson from '../../data/fieldTest.json';
import type { FieldSetup } from './types';

/** The prototype test configuration (data-driven: src/data/fieldTest.json). */
export const FIELD_TEST = fieldTestJson as unknown as FieldSetup & { faction: string };
