import { test } from "node:test";
import assert from "node:assert/strict";

import { playDoa } from "./tts.js";

test("doa play uses Arabic TTS", () => {
  const calls = [];
  global.speechSynthesis = { speak: (u) => calls.push(u) };
  global.SpeechSynthesisUtterance = function (t) {
    this.text = t;
  };
  playDoa("لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].text, "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ");
  assert.equal(calls[0].lang, "ar-SA");
});
