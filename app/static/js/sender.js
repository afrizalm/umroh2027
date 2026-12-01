// Per-device chat sender identity (fix wave I1).
//
// The couple shares one chat room, but each phone must send as its own
// person. The choice is stored in localStorage under SENDER_KEY as
// "name1" | "name2" (default "name1"); `resolveSender` is the pure
// resolution of that stored choice against the editable names, kept
// free of storage/DOM access so it can be unit-tested on its own.

export const SENDER_KEY = "umrah-sender";

export function resolveSender(names, stored) {
  return stored === "name2" ? names.name2 : names.name1;
}
