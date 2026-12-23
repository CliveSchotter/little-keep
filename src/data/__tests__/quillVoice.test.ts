import type { Luck } from '../../game/luck';
import { MINI_GAMES } from '../miniGames';
import tales from '../quillTales.json';
import { DIE_VOICE, TALE_VOICE } from '../quillVoice';
import type { QuestId } from '../types';

describe("Old Quill's voice", () => {
  const told = (Object.keys(MINI_GAMES) as QuestId[]).filter((id) => MINI_GAMES[id]!.die);

  // When this fails, change quillTales.json and record those clips again with scripts/build-quill-voice.py.
  it('says what the cards say', () => {
    const words = Object.fromEntries(
      told.flatMap((id) => [
        [id, MINI_GAMES[id]!.story],
        ...(Object.entries(MINI_GAMES[id]!.die!) as [Luck, string][]).map(([luck, text]) => [`${id}-${luck}`, text]),
      ])
    );
    expect(tales).toEqual(words);
  });

  it('has a recording for every tale and every roll', () => {
    expect(Object.keys(TALE_VOICE).sort()).toEqual([...told].sort());
    expect(Object.keys(DIE_VOICE).sort()).toEqual([...told].sort());
    for (const id of told) expect(Object.keys(DIE_VOICE[id]!).sort()).toEqual(Object.keys(MINI_GAMES[id]!.die!).sort());
  });
});
