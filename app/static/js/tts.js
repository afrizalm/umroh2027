// Reads a doa aloud in Arabic via the Web Speech API.
// Kept as a small ES module so it can be unit-tested in Node with
// stubbed speechSynthesis / SpeechSynthesisUtterance globals.
export function playDoa(arabicText) {
  const utterance = new SpeechSynthesisUtterance(arabicText);
  utterance.lang = "ar-SA";
  speechSynthesis.speak(utterance);
}
