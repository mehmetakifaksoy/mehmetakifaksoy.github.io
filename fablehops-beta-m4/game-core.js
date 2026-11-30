/* FableHops M3 — pure game rules, no DOM, no analytics, no network.
 * Character identity is the scrambled tile index, not the letter. This makes
 * duplicate letters deterministic and prevents the 'all slots filled' hint bug.
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) module.exports = exported;
  else root.FableCore = exported;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const STORAGE_KEY = 'fablehops-m4:progress:v3';
  const PREVIOUS_KEY = 'fablehops-m3:progress:v2';
  const SAVE_VERSION = 3;
  const TYPE_PUZZLE = 'puzzle';

  function stableSeed(storyId, sceneId) {
    const text = `${storyId || ''}/${sceneId || ''}`;
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < text.length; i += 1) {
      const c = text.charCodeAt(i);
      hash = Math.imul(hash ^ (c & 255), 16777619) >>> 0;
      hash = Math.imul(hash ^ (c >>> 8), 16777619) >>> 0;
    }
    return hash >>> 0;
  }

  class WordPuzzle {
    constructor(answer, seed) {
      const clean = String(answer || '').trim().toUpperCase();
      if (!/^[A-Z]{1,8}$/.test(clean)) throw new Error('Only 1–8 letters A–Z are accepted');
      this.answer = clean;
      this.tiles = clean.split('');
      this.slots = Array(this.tiles.length).fill(-1);
      let state = (seed >>> 0) || 0x9e3779b9;
      for (let i = this.tiles.length - 1; i > 0; i -= 1) {
        state ^= (state << 13); state >>>= 0;
        state ^= state >>> 17; state >>>= 0;
        state ^= state << 5; state >>>= 0;
        const j = state % (i + 1);
        [this.tiles[i], this.tiles[j]] = [this.tiles[j], this.tiles[i]];
      }
      if (this.tiles.length > 1 && this.tiles.join('') === clean && new Set(this.tiles).size > 1) {
        this.tiles.push(this.tiles.shift());
        if (this.tiles.join('') === clean) this.tiles.reverse();
      }
    }
    get length() { return this.tiles.length; }
    get complete() { return this.slots.every(n => n >= 0); }
    get text() { return this.slots.map(i => i < 0 ? '_' : this.tiles[i]).join(''); }
    get correct() { return this.complete && this.text === this.answer; }
    used(tileIndex) { return this.slots.includes(tileIndex); }
    place(tileIndex, slotIndex) {
      if (!Number.isInteger(tileIndex) || !Number.isInteger(slotIndex)) return false;
      if (tileIndex < 0 || tileIndex >= this.length || slotIndex < 0 || slotIndex >= this.length || this.slots[slotIndex] !== -1) return false;
      const old = this.slots.indexOf(tileIndex);
      if (old >= 0) this.slots[old] = -1;
      this.slots[slotIndex] = tileIndex;
      return true;
    }
    tap(tileIndex) {
      if (this.used(tileIndex)) return false;
      const empty = this.slots.indexOf(-1);
      return empty >= 0 && this.place(tileIndex, empty);
    }
    remove(slotIndex) {
      if (slotIndex < 0 || slotIndex >= this.length || this.slots[slotIndex] < 0) return false;
      this.slots[slotIndex] = -1;
      return true;
    }
    clear() { this.slots.fill(-1); }
    snapshot() { return this.slots.slice(); }
    restore(slots) {
      if (!Array.isArray(slots) || slots.length !== this.length) return false;
      const seen = new Set();
      for (const id of slots) {
        if (!Number.isInteger(id) || id < -1 || id >= this.length || (id >= 0 && seen.has(id))) return false;
        if (id >= 0) seen.add(id);
      }
      this.slots = slots.slice();
      return true;
    }
    hint() {
      for (let target = 0; target < this.length; target += 1) {
        const existing = this.slots[target];
        if (existing >= 0 && this.tiles[existing] === this.answer[target]) continue;
        let replacement = this.tiles.findIndex((letter, idx) => letter === this.answer[target] && !this.used(idx));
        if (replacement < 0) {
          replacement = this.slots.find(id => id >= 0 && this.tiles[id] === this.answer[target] && this.tiles[id] !== this.answer[this.slots.indexOf(id)]);
        }
        if (replacement < 0 || replacement === undefined) return false;
        const previous = this.slots.indexOf(replacement);
        if (previous >= 0) this.slots[previous] = -1;
        this.slots[target] = replacement;
        return true;
      }
      return false;
    }
  }

  function freshChapter() {
    return { completedScenes: 0, puzzleScene: -1, solvedScene: -1, draftSlots: null, quizIndex: 0, quizAnsweredIndex: -1, score: 0, finished: false };
  }
  function freshSave() {
    return { version: SAVE_VERSION, stories: {}, sound: true, reduceMotion: false, replayCount: 0 };
  }
  function ensureChapter(save, storyId) {
    if (!save.stories[storyId]) save.stories[storyId] = freshChapter();
    return save.stories[storyId];
  }
  // Progress comes from untrusted browser storage. Validate every value rather than
  // copying arbitrary JSON keys onto application objects (prototype-pollution safe).
  const within=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
  function sanitiseChapter(raw) {
    const out=freshChapter();
    if (!raw||typeof raw!=='object'||Array.isArray(raw)) return out;
    for (const key of ['completedScenes','quizIndex','score']) {
      if (within(raw[key],0,key==='completedScenes'?6:key==='quizIndex'?5:10)) out[key]=raw[key];
    }
    for (const key of ['puzzleScene','solvedScene','quizAnsweredIndex']) {
      if (within(raw[key],-1,6)) out[key]=raw[key];
    }
    if (Array.isArray(raw.draftSlots)&&raw.draftSlots.length<=8 &&
      raw.draftSlots.every(x=>within(x,-1,7))) out.draftSlots=raw.draftSlots.slice();
    out.finished=raw.finished===true && out.completedScenes===6;
    return out;
  }
  function loadSave(storage) {
    try {
      const raw=storage&&(storage.getItem(STORAGE_KEY)||storage.getItem(PREVIOUS_KEY));
      if (!raw||raw.length>50_000) return freshSave();
      const data=JSON.parse(raw);
      if (!data||![SAVE_VERSION,2].includes(data.version)||!data.stories||typeof data.stories!=='object'||Array.isArray(data.stories)) return freshSave();
      const save=freshSave();
      save.sound=data.sound!==false;save.reduceMotion=data.reduceMotion===true;
      for (const [id,progress] of Object.entries(data.stories).slice(0,12)) {
        if (/^[a-z][a-z0-9-]{1,48}$/.test(id)) save.stories[id]=sanitiseChapter(progress);
      }
      return save;
    } catch (_) { return freshSave(); }
  }
  function storeSave(storage, data) {
    try { storage && storage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; }
    catch (_) { return false; }
  }
  function routeForChapter(story, progress) {
    if (progress.finished) return 'ending';
    if (progress.completedScenes >= story.scenes.length) return 'quiz';
    if (progress.puzzleScene === progress.completedScenes) return TYPE_PUZZLE;
    return 'reading';
  }
  function beginPuzzle(progress) {
    progress.puzzleScene = progress.completedScenes;
    if (progress.solvedScene!==progress.completedScenes) progress.solvedScene=-1;
  }
  function finishScene(progress, sceneCount) {
    if (progress.completedScenes >= sceneCount) return false;
    progress.completedScenes += 1;
    progress.puzzleScene = -1;
    progress.solvedScene = -1;
    progress.draftSlots = null;
    progress.pendingAdvance = false;
    return true;
  }
  function markSceneSolved(progress) {
    if (progress.puzzleScene!==progress.completedScenes) return false;
    progress.solvedScene=progress.completedScenes;return true;
  }
  // A quiz answer cannot be scored twice, including after page reload.
  function markQuizAnswered(progress, firstTry) {
    if (progress.quizAnsweredIndex===progress.quizIndex) return false;
    progress.quizAnsweredIndex=progress.quizIndex;
    if (firstTry) progress.score=Math.min(10,progress.score+1);
    return true;
  }
  function canReadAgain(progress) { return progress.puzzleScene !== progress.completedScenes; }
  function validateBook(book) {
    const errors = [];
    if (!book || !Array.isArray(book.stories) || book.stories.length !== 12) errors.push('Exactly twelve stories required in M3 preview');
    if (!book || !Array.isArray(book.stories)) return errors;
    const ids = new Set(); const identities = new Set(); const themes = new Set();
    book.stories.forEach(story => {
      if (!story.id || ids.has(story.id)) errors.push('Story ID missing or duplicated: ' + story.id);
      ids.add(story.id);
      if (!story.characterIdentity || identities.has(story.characterIdentity)) errors.push('Visual identity missing/duplicated: ' + story.id);
      identities.add(story.characterIdentity);
      if (!/^#[0-9A-Fa-f]{6}$/.test(story.themeHex || '')) errors.push('Invalid theme: ' + story.id);
      themes.add(story.themeHex);
      if (!story.scenes || story.scenes.length !== 6) errors.push('Expected six scenes: ' + story.id);
      if (!story.reviews || story.reviews.length < 2) errors.push('Expected two+ questions: ' + story.id);
      (story.scenes || []).forEach(sc => {
        if (!/^[A-Z]{1,8}$/.test(sc.word)) errors.push('Invalid word: ' + story.id + '/' + sc.id);
        if ((sc.sentence.match(/\{word\}/g) || []).length !== 1) errors.push('Invalid sentence: ' + story.id + '/' + sc.id);
        if (!sc.emotion || !sc.narration || !sc.stage) errors.push('Missing emotion, narration or art: ' + story.id + '/' + sc.id);
      });
      (story.reviews || []).forEach(q => {
        if (!q.options || q.options.length < 2 || q.correctIndex < 0 || q.correctIndex >= q.options.length) errors.push('Invalid quiz: ' + story.id + '/' + q.id);
        if (q.reviewKind === 'picture' && q.options && new Set(q.options.map(op => op.art)).size < q.options.length) errors.push('Ambiguous picture options: ' + story.id + '/' + q.id);
      });
    });
    if (themes.size < 9) errors.push('Story covers insufficiently differentiated');
    return errors;
  }

  return { WordPuzzle, stableSeed, freshChapter, freshSave, ensureChapter, loadSave, storeSave,
    routeForChapter, beginPuzzle, finishScene, markSceneSolved, markQuizAnswered, canReadAgain, validateBook, STORAGE_KEY };
});