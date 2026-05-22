export type ClassValue =
  | string
  | number
  | null
  | false
  | undefined
  | Record<string, boolean>
  | ClassValue[];

const flatten = (value: ClassValue, out: string[]): void => {
  if (!value) return;
  if (typeof value === 'string' || typeof value === 'number') {
    out.push(String(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) flatten(v, out);
    return;
  }
  for (const key of Object.keys(value)) {
    if (value[key]) out.push(key);
  }
};

export const cn = (...inputs: ClassValue[]): string => {
  const out: string[] = [];
  flatten(inputs, out);
  return out.join(' ');
};
