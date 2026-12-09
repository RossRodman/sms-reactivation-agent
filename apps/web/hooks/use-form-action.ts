'use client';

import { startTransition, useActionState, useEffect, type SubmitEvent } from 'react';
import { useToast } from '@desk/ui';
import { IDLE, type ActionState } from '@/lib/action-state';

type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

export function useFormAction(action: FormAction) {
  const [state, dispatch, pending] = useActionState(action, IDLE);
  const notify = useToast();
  useEffect(() => {
    if (state.status === 'ok') notify('success', state.message);
    if (state.status === 'error' && Object.keys(state.fieldErrors).length === 0) {
      notify('danger', state.message);
    }
  }, [state, notify]);
  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => {
      dispatch(formData);
    });
  };
  const errors = (key: string): string | undefined =>
    state.status === 'error' ? state.fieldErrors[key] : undefined;
  return { state, pending, form: { onSubmit, errors } };
}
