import { initializeApp } from "firebase/app";
import { browserLocalPersistence, initializeAuth, signInAnonymously } from "firebase/auth";
import {
  child, forceWebSockets, getDatabase, goOffline, goOnline, onChildAdded, onDisconnect, onValue, ref, remove,
  serverTimestamp, set,
} from "firebase/database";

const CODE_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

forceWebSockets(); // the fallback loads scripts, which the Content Security Policy blocks
const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
});
const auth = initializeAuth(app, { persistence: browserLocalPersistence });
const db = getDatabase(app);

const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => CODE_CHARS[n % 36]).join("");

// Every visitor gets an anonymous account, so the database rules can tell the two sides apart.
export const signIn = async () => (await signInAnonymously(auth)).user.uid;

// The free plan allows 100 connections at once, so stay connected only while pairing.
let openRooms = 0;
const leave = () => --openRooms || goOffline(db);

// Introduces two browsers through a short-lived record in the database. database.rules.json decides who may do what.
// Without a code this opens a new room. Rejects with code PERMISSION_DENIED when the code can't be used.
export const openRoom = async ({ uid, code, onGuest, onMessage, onClosed }) => {
  const isHost = !code;
  code ??= newCode(); // a clash with one in use is refused, but the odds are 1 in 2 billion
  const room = ref(db, `rooms/${code}`);
  const [mine, theirs] = isHost ? ["fromHost", "fromGuest"] : ["fromGuest", "fromHost"];
  let sent = 0;

  if (!openRooms++) goOnline(db);
  try {
    await Promise.all([
      isHost ? set(room, { host: uid, createdAt: serverTimestamp() }) : set(child(room, "guest"), uid),
      onDisconnect(room).remove(), // codes are single use: the room goes as soon as either side leaves
    ]);
  } catch (error) {
    leave();
    throw error;
  }

  const listeners = [
    onValue(child(room, "host"), (host) => host.exists() || onClosed(), onClosed),
    onChildAdded(child(room, theirs), (message) => onMessage(message.val()), () => {}),
  ];
  if (isHost) listeners.push(onValue(child(room, "guest"), (guest) => guest.exists() && onGuest(), () => {}));

  return {
    code,
    send: (text) => set(child(room, `${mine}/${sent++}`), text).catch(() => {}), // refused once the other side has left
    close() {
      listeners.forEach((stop) => stop());
      if (leave()) remove(room).catch(() => {}); // still connected for another room, so leaving didn't close this one
    },
  };
};
