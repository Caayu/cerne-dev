import type { Sanitizer } from './contract.ts';

/** Defeitos propositais: um sanitizer só é usado depois de acusar o seu. */
export const POSITIVE_CONTROL: Record<Sanitizer, string> = {
  address: 'int main() { int* p = new int(1); delete p; volatile int* q = p; return *q; }\n',
  undefined: 'int main() { volatile int x = 2147483647; x = x + 1; return 0; }\n',
};
