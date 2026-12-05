/** Typed Object.values (keeps the recorder free of casts). */
export const Object_values = <T,>(o: Record<string, T>): T[] => Object.values(o);
