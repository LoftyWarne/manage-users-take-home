import { setGlobalOptions } from 'firebase-functions';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp();
setGlobalOptions({ maxInstances: 10 });

export const deleteUser = onCall<{ id: string }>({ invoker: 'public' }, async (request) => {
  const { id } = request.data;
  if (!id || typeof id !== 'string') {
    throw new HttpsError('invalid-argument', 'id is required');
  }
  await getFirestore(getApp(), 'manage-users-take-home').doc(`users/${id}`).delete();
  return { ok: true as const };
});
