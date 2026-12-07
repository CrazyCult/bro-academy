'use client';

import { createContext, useContext } from 'react';
import type { CalcError } from '@/lib/rules/types';

/**
 * Contexte du formulaire d'un scénario : erreurs de calcul par champ
 * et signalement des saisies en cours invalides (non propagées au calcul).
 */
export type FormCtx = {
  idPrefix: string;
  errorFor: (name: string) => string | undefined;
  reportInvalid: (name: string, invalid: boolean) => void;
};

export const FormContext = createContext<FormCtx>({
  idPrefix: 'f',
  errorFor: () => undefined,
  reportInvalid: () => {},
});

export function useForm() {
  return useContext(FormContext);
}

export function errorsByField(errors: CalcError[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of errors) if (e.field && !out[e.field]) out[e.field] = e.message;
  return out;
}
