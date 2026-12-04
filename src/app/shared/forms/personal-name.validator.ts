import { ValidatorFn } from '@angular/forms';

export const personalNameWithoutNumbers: ValidatorFn = ({ value }) =>
  typeof value === 'string' && /\p{N}/u.test(value) ? { nameContainsNumber: true } : null;
