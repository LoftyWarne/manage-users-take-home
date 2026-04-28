import { setGlobalOptions } from 'firebase-functions';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp();
setGlobalOptions({ maxInstances: 10 });

// invoker: 'public' — no auth in scope; the function's own input
// check and Firestore rules carry defence-in-depth. See DEC-17.
//
// Admin SDK delete bypasses `allow delete: if false` in firestore.rules;
// this is the only path that can remove a user. See DEC-14, DEC-18.
//
// Database id 'manage-users-take-home' must match the client's
// getFirestore(getApp(), '…') in app.config.ts.
export const deleteUser = onCall<{ id: string }>({ invoker: 'public' }, async (request) => {
  const { id } = request.data;
  if (!id || typeof id !== 'string') {
    throw new HttpsError('invalid-argument', 'id is required');
  }
  await getFirestore(getApp(), 'manage-users-take-home').doc(`users/${id}`).delete();
  return { ok: true as const };
});
