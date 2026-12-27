import type { Luck } from '../game/luck';
import type { QuestId } from './types';

/** Old Quill's recordings, made by scripts/build-quill-voice.py from the words in quillTales.json. */
export const TALE_VOICE: Partial<Record<QuestId, number>> = {
  gate: require('../../assets/game/voice/gate.mp3'),
  scarecrow: require('../../assets/game/voice/scarecrow.mp3'),
  stone: require('../../assets/game/voice/stone.mp3'),
  golem: require('../../assets/game/voice/golem.mp3'),
  tiptoe: require('../../assets/game/voice/tiptoe.mp3'),
};

/** What he says about a roll of the die. */
export const DIE_VOICE: Partial<Record<QuestId, Record<Luck, number>>> = {
  gate: {
    twist: require('../../assets/game/voice/gate-twist.mp3'),
    help: require('../../assets/game/voice/gate-help.mp3'),
    great: require('../../assets/game/voice/gate-great.mp3'),
  },
  scarecrow: {
    twist: require('../../assets/game/voice/scarecrow-twist.mp3'),
    help: require('../../assets/game/voice/scarecrow-help.mp3'),
    great: require('../../assets/game/voice/scarecrow-great.mp3'),
  },
  stone: {
    twist: require('../../assets/game/voice/stone-twist.mp3'),
    help: require('../../assets/game/voice/stone-help.mp3'),
    great: require('../../assets/game/voice/stone-great.mp3'),
  },
  golem: {
    twist: require('../../assets/game/voice/golem-twist.mp3'),
    help: require('../../assets/game/voice/golem-help.mp3'),
    great: require('../../assets/game/voice/golem-great.mp3'),
  },
  tiptoe: {
    twist: require('../../assets/game/voice/tiptoe-twist.mp3'),
    help: require('../../assets/game/voice/tiptoe-help.mp3'),
    great: require('../../assets/game/voice/tiptoe-great.mp3'),
  },
};

/** What he says in the dragon stone scene, in order. The words are in sceneLines.json. */
export const STONE_VOICE: number[] = [
  require('../../assets/game/voice/scene-stone-1.mp3'),
  require('../../assets/game/voice/scene-stone-2.mp3'),
  require('../../assets/game/voice/scene-stone-3.mp3'),
];
/** Seconds of lute before he speaks in a scene clip (LEAD_SCENE in scripts/build-quill-voice.py). */
export const SCENE_LEAD = 0.5;
