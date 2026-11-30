/* FableHops M4 feedback beta. This is a preview, NOT a native APK/IPA.
 * DOM rendering is separated from tested game-core.js. Deliberately no telemetry,
 * cookies, analytics SDK, external requests or fabricated purchase functionality.
 */
(() => {
  'use strict';
  const book = window.FABLEHOPS_BOOK;
  const Core = window.FableCore;
  const app = document.getElementById('app');
  const reviewMode = new URLSearchParams(location.search).has('review');
  let storage = null;
  try { storage = window.localStorage; } catch (_) { /* private/file mode */ }
  const save = Core.loadSave(storage);
  const errors = Core.validateBook(book);
  const state = {
    story: null, screen: 'library', puzzle: null, replayChapter: null,
    solved: false, quizWrong: false, quizCorrect: false, status: '',
  };
  const originalIds = new Set(['hare-tortoise', 'frogs-ox', 'ants-grasshopper', 'lion-mouse']);
  const artPrefix = { hareScene:'hare-tortoise', frogScene:'frogs-ox', antScene:'ants-grasshopper', lionScene:'lion-mouse' };
  const $ = (selector, parent=document) => parent.querySelector(selector);
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const persist = () => Core.storeSave(storage, save);
  const dataStory = id => book.stories.find(s => s.id === id);
  const chapter = () => state.replayChapter || Core.ensureChapter(save, state.story.id);
  const scene = () => state.story.scenes[Math.min(chapter().completedScenes, state.story.scenes.length-1)];
  const sceneImg = (story, s) => {
    const path = `assets/${encodeURIComponent(story.id)}/${encodeURIComponent(s.stage)}.jpg`;
    return window.FABLEHOPS_INLINE_ART?.[path] || path;
  };
  const chapterCover = story => sceneImg(story, story.scenes[0]);
  const setTheme = story => document.documentElement.style.setProperty('--story-color',story ? story.themeHex : '#bd9d65');
  const scrollTop = () => window.scrollTo({top:0,behavior:save.reduceMotion?'instant':'smooth'});
  const statusLive = message => { $('#live').textContent = message; };
  const toButton = (label, action, tone='forest', extra='') => `<button type="button" class="button ${tone} ${extra}" data-action="${action}">${label}</button>`;
  const back = (label='← Story library') => `<div class="nav-top">${toButton(esc(label),'library','ghost')}</div>`;

  function optionImage(art) {
    if (!art) return null;
    if (art.startsWith('storyScene:')) {
      const [,sid,stage] = art.split(':'); const path=`assets/${encodeURIComponent(sid)}/${encodeURIComponent(stage)}.jpg`; return window.FABLEHOPS_INLINE_ART?.[path] || path;
    }
    const idx = art.indexOf(':');
    if (idx > 0) {
      const sid = artPrefix[art.slice(0,idx)];
      if (sid) {const path=`assets/${sid}/${encodeURIComponent(art.slice(idx+1))}.jpg`;return window.FABLEHOPS_INLINE_ART?.[path]||path;}
    }
    const path = `assets/portraits/${encodeURIComponent(art)}.jpg`;
    return window.FABLEHOPS_INLINE_ART?.[path] || path;
  }
  function displayMoods() {
    const sc = scene();
    return reviewMode ? `<div class="review-debug">Art QA · ${esc(sc.emotion)} · ${esc(sc.assetStatus||'')}</div>` : '';
  }
  function imageCaption(st,sc) {
    return `<span>Chapter ${book.stories.indexOf(st)+1} · Scene ${st.scenes.indexOf(sc)+1} of 6</span><span>${esc(st.theme)}</span>`;
  }
  function showImage(st,sc,additional='') {
    return `<figure class="illustration-card scene-motion ${additional}"><img src="${sceneImg(st,sc)}" alt="Illustrated scene from ${esc(st.titleEn)}: ${esc(sc.narration)}" loading="eager"><figcaption class="scene-foot">${imageCaption(st,sc)}</figcaption></figure>`;
  }
  function progressDots(index) {
    return `<div class="chapter-progress" aria-label="Story scene ${index+1} of 6">${Array.from({length:6},(_,i)=>`<span class="dot ${i<index?'done':i===index?'active':''}"></span>`).join('')}</div>`;
  }
  function renderLibrary() {
    state.screen='library'; state.story=null; state.puzzle=null; state.replayChapter=null;
    setTheme(null);
    const first=book.stories[0];
    app.innerHTML=`
      <section class="hero" aria-label="FableHops welcome">
        <div class="hero-copy">
          <p class="eyebrow">Welcome to the enchanted library</p>
          <h1>Where stories come alive.</h1>
          <p>Turn the page, meet unforgettable animals, and unlock every adventure one word at a time.</p>
          <div class="button-row">${toButton('Start Adventure →','first','primary')}${toButton('Explore all stories','jump-library','light')}</div>
        </div>
        <div class="hero-art"><img src="${chapterCover(first)}" alt="The hare and tortoise meet in a bright storybook forest"></div>
      </section>
      <section id="library" aria-label="Story library">
        <div class="library-heading"><div><p class="eyebrow">Your little library</p><h2>Choose an adventure</h2><p class="subtle">Twelve fables. Six scenes in every story.</p></div><span class="eyebrow">${book.stories.filter(s=>Core.ensureChapter(save,s.id).finished).length} / 12 completed</span></div>
        <div class="book-grid">${book.stories.map((st,i)=>{
          const prog=Core.ensureChapter(save,st.id);const percent=(prog.finished?100:Math.round(prog.completedScenes/6*100));
          return `<button class="book-card" type="button" data-open="${esc(st.id)}" style="--story-color:${st.themeHex}" aria-label="Open ${esc(st.titleEn)}">
            <div class="book-image-wrap"><img src="${chapterCover(st)}" alt="${esc(st.titleEn)} story illustration" loading="lazy"></div>
            ${st.artStatus==='concept'?'<span class="concept-chip">BETA ART</span>':''}
            <div class="book-info"><span class="book-ordinal">CHAPTER ${String(i+1).padStart(2,'0')}</span>
              <span class="book-title">${esc(st.titleEn)}</span><span class="book-subtitle">${esc(st.subtitleEn)}</span>
              <div class="book-progress"><span class="progress-track"><span class="progress-fill" style="display:block;width:${percent}%"></span></span><span>${prog.finished?'✓ Finished':`${percent}%`}</span></div>
            </div></button>`;
        }).join('')}</div>
      </section>
      <section class="confidence" aria-label="Development preview information"><strong>Feedback beta · M4:</strong> Explore all twelve stories and tell us which scenes, words or controls could be better. Some chapters still use draft illustrations and device text-to-speech. No ads, payments or accounts.</section>
    `;
    persist(); scrollTop();
  }
  function enterStory(id, replay=false) {
    state.story=dataStory(id);
    if (!state.story) return;
    state.replayChapter=replay?Core.freshChapter():null;
    state.quizCorrect=false;state.quizWrong=false;state.solved=false;state.status='';state.puzzle=null;
    setTheme(state.story);
    const route=Core.routeForChapter(state.story,chapter());
    if (route==='puzzle') enterPuzzle(false);
    else if (route==='quiz') renderQuiz();
    else if (route==='ending') renderFinish();
    else renderReading();
    scrollTop();
  }
  function renderReading() {
    if (!Core.canReadAgain(chapter())) { enterPuzzle(false); return; } // cannot cheat by home/reopening
    state.screen='reading';state.status='';
    const st=state.story,sc=scene(),progress=chapter();
    app.innerHTML=`${back()}<div class="chapter-topline"><span class="eyebrow">${esc(st.titleEn)}</span><span class="chapter-step"><strong>${progress.completedScenes+1}</strong> / 6</span></div>
      ${progressDots(progress.completedScenes)}<section class="reading-layout" aria-label="Story scene">
        ${showImage(st,sc)}
        <div class="storybook-panel narration-card"><p class="eyebrow">A page from the forest</p><h1>${esc(st.titleEn)}</h1>${displayMoods()}
        <p class="read-aloud">${esc(sc.narration)}</p><p class="read-description">Listen if you'd like, then discover a word from this scene.</p>
        <div class="reading-actions">${toButton('▶ Listen to this page','listen-read','light')}${toButton('Play Word Puzzle →','begin-puzzle','forest','full')}</div>
        <p class="footer-help">No timer. Take your time and enjoy the story.</p>
        </div></section>`;
  }
  function enterPuzzle(newEntry) {
    if (newEntry) { Core.beginPuzzle(chapter()); if (!state.replayChapter) persist(); }
    state.screen='puzzle';
    const sc=scene();
    if (!state.puzzle || state.puzzle.answer!==sc.word) {
      state.puzzle=new Core.WordPuzzle(sc.word,Core.stableSeed(state.story.id,sc.id));
      if (chapter().draftSlots) state.puzzle.restore(chapter().draftSlots);
      state.solved=chapter().solvedScene===chapter().completedScenes && state.puzzle.correct;
    }
    renderPuzzle();
  }
  function saveTiles() {
    chapter().draftSlots=state.puzzle.snapshot(); if (!state.replayChapter) persist();
  }
  function renderPuzzle() {
    state.screen='puzzle';
    const st=state.story,sc=scene(),prog=chapter(),p=state.puzzle;
    const blank= `<span class="missing-word" aria-label="Missing ${sc.word.length}-letter word">${'_ '.repeat(sc.word.length).trim()}</span>`;
    const phrase=esc(sc.sentence).replace('{word}',blank);
    const tileButtons=p.tiles.map((letter,id)=>p.used(id)?'':`<button class="letter-tile" data-tile="${id}" draggable="true" aria-label="Add letter ${letter}">${esc(letter)}</button>`).join('');
    app.innerHTML=`${back('← Story library')}<div class="chapter-topline"><span class="eyebrow">${esc(st.titleEn)} · Word discovery</span><span class="chapter-step"><strong>${prog.completedScenes+1}</strong> / 6</span></div>
      ${progressDots(prog.completedScenes)}<section class="puzzle-layout" aria-label="Word puzzle">
      ${showImage(st,sc,state.solved?'solved':'')}
      <div class="paper-card puzzle-card"><p class="eyebrow">A magic word opens the next page</p><h2>Find the missing word</h2>
      ${displayMoods()}<div class="word-sentence">${phrase}</div>
      <p class="subtle">Tap the letters to place them in the boxes. Tap any filled box to move its letter back.</p>
      <div class="slot-row" role="group" aria-label="Word answer slots">${p.slots.map((tileId,i)=>`<button class="letter-slot ${tileId>=0?'filled':''} ${state.solved?'solved':''}" data-slot="${i}" aria-label="Letter position ${i+1}${tileId>=0?' '+p.tiles[tileId]:', empty'}">${tileId>=0?esc(p.tiles[tileId]):'·'}</button>`).join('')}</div>
      <div class="tile-row" role="group" aria-label="Available letter tiles">${tileButtons}</div>
      ${state.status?`<div class="response ${state.solved?'winner':state.status.startsWith('Almost')?'try':'help'}" role="status">${esc(state.status)}</div>`:''}
      ${state.solved?`<div class="correct-celebration" role="status" aria-live="polite"><span aria-hidden="true">✦</span> Correct! <span aria-hidden="true">✦</span></div><div class="learning-word"><strong>${esc(sc.word)}</strong><span>${esc(sc.meaningEn)}</span></div><div class="puzzle-actions">${toButton('▶ Hear the word','listen-word','light')}</div><div class="next-cta" id="next-cta">${toButton(prog.completedScenes===5?'Next · Story Quiz →':'Next Page →','advance','forest','next-button full')}</div>`:
      `<div class="puzzle-actions">${toButton('Check Answer ✓','check-word','forest')}${toButton('A little hint','hint','light')}${toButton('Clear letters','clear','ghost')}${toButton('▶ Hear a clue','listen-clue','ghost')}</div>`}
      <p class="footer-help">Need help? Use a hint or listen again. Your story progress stays safe.</p>
      </div></section>`;
    const slots=Array.from(app.querySelectorAll('[data-slot]'));
    slots.forEach(el=>{
      el.addEventListener('dragover',ev=>ev.preventDefault());
      el.addEventListener('drop',ev=>{
        ev.preventDefault();const id=Number(ev.dataTransfer.getData('text/plain'));
        if (!state.solved && p.place(id,Number(el.dataset.slot))) {state.status='';saveTiles();renderPuzzle();}
      });
    });
    app.querySelectorAll('[data-tile]').forEach(el=>{
      el.addEventListener('dragstart',ev=>ev.dataTransfer.setData('text/plain',el.dataset.tile));
    });
  }
  function tapTile(index) {
    if (state.screen!=='puzzle'||state.solved)return;
    if (state.puzzle.tap(index)) {state.status='';saveTiles();renderPuzzle();}
  }
  function tapSlot(index) {
    if (state.screen!=='puzzle'||state.solved)return;
    if (state.puzzle.remove(index)) {state.status='';saveTiles();renderPuzzle();}
  }
  function checkWord() {
    if (state.puzzle.correct) {
      state.solved=true;Core.markSceneSolved(chapter());if(!state.replayChapter)persist();
      state.status='Correct! You unlocked the next page.';
      statusLive('Correct. You found the word '+scene().word+'. Next Page is ready.');
    } else if (!state.puzzle.complete) {
      state.status='A few letters are still missing. You can do it!';
    } else { state.status='Almost! Try a different order, or take a hint.'; }
    renderPuzzle();
    if(state.solved) requestAnimationFrame(()=>$('#next-cta')?.scrollIntoView({block:'nearest',behavior:save.reduceMotion?'instant':'smooth'}));
  }
  function advance() {
    if (!state.solved) return;
    const st=state.story,prog=chapter();
    Core.finishScene(prog,st.scenes.length);
    state.puzzle=null;state.solved=false;state.status='';
    if (!state.replayChapter) persist();
    if (prog.completedScenes===st.scenes.length)renderQuiz(); else renderReading();
    scrollTop();
  }
  function renderQuiz() {
    state.screen='quiz';state.quizCorrect=false;
    const st=state.story,prog=chapter(),q=st.reviews[prog.quizIndex];
    if (!q) {prog.finished=true;if(!state.replayChapter)persist();renderFinish();return;}
    const illustration=sceneImg(st,st.scenes[Math.min(prog.quizIndex*2,5)]);
    const alreadyAnswered=prog.quizAnsweredIndex===prog.quizIndex;
    state.quizCorrect=alreadyAnswered;
    app.innerHTML=`${back('← Story library')}<div class="quiz-shell">
      <div class="quiz-intro"><p class="eyebrow">Story Challenge · Question ${prog.quizIndex+1} / ${st.reviews.length}</p>
        <h2>${esc(st.titleEn)}</h2><p class="subtle">Remember the adventure, then pick the best answer.</p></div>
      <section class="paper-card quiz-main" aria-label="Story comprehension quiz">
        <img src="${illustration}" alt="Storybook scene from ${esc(st.titleEn)}" style="max-height:225px;max-width:100%;object-fit:contain;border-radius:15px;margin:0 auto">
        <p class="quiz-question">${esc(q.question)}</p>
        <p class="subtle" style="text-align:center">${esc(q.supportEn || 'Think about what happened in the story.')}</p>
        <div class="quiz-options">${q.options.map((op,i)=>{
          const url=q.reviewKind==='picture'?optionImage(op.art):null;
          return `<button class="quiz-option ${alreadyAnswered&&i===q.correctIndex?'is-correct':''}" data-answer="${i}" aria-label="Answer ${i+1}: ${esc(op.labelEn)}">
            ${url?`<img src="${url}" alt="${esc(op.labelEn)}" loading="lazy">`:''}<span>${esc(op.labelEn)}</span>
          </button>`;
        }).join('')}</div>
        <div id="answer-feedback" class="response ${alreadyAnswered?'winner':'help'}" aria-live="polite">${alreadyAnswered?'Correct! You can continue.':'Choose an answer. You can try again if you need to.'}</div>
        <div class="quiz-next" id="quiz-next">${alreadyAnswered?toButton(prog.quizIndex===st.reviews.length-1?'Finish Story →':'Next →','next-quiz','forest','next-button'):''}</div>
      </section></div>`;
  }
  function chooseAnswer(index) {
    if (state.screen!=='quiz'||state.quizCorrect)return;
    const prog=chapter(),q=state.story.reviews[prog.quizIndex];
    if (index!==q.correctIndex) {
      state.quizWrong=true;
      const button=app.querySelector(`[data-answer="${index}"]`);
      if(button) button.classList.add('is-wrong');
      $('#answer-feedback').textContent='Good try! Think about what happened and choose again.';
      statusLive('Not quite. Please try again.');return;
    }
    state.quizCorrect=true;
    Core.markQuizAnswered(prog,!state.quizWrong);
    app.querySelectorAll('[data-answer]').forEach(button=>{button.disabled=true;if(Number(button.dataset.answer)===index)button.classList.add('is-correct');});
    $('#answer-feedback').textContent='Correct! Great remembering.';
    $('#quiz-next').innerHTML=toButton(prog.quizIndex===state.story.reviews.length-1?'Finish Story →':'Next →','next-quiz','forest','next-button');
    if (!state.replayChapter)persist();
    statusLive('Correct answer. Next question is ready.');
  }
  function nextQuiz() {
    if (!state.quizCorrect)return;
    const prog=chapter();prog.quizIndex++;state.quizWrong=false;state.quizCorrect=false;
    if(!state.replayChapter)persist();
    if(prog.quizIndex>=state.story.reviews.length){prog.finished=true;if(!state.replayChapter)persist();renderFinish();}
    else renderQuiz();
    scrollTop();
  }
  function renderFinish(){
    state.screen='ending';const st=state.story,prog=chapter();
    const wordList=st.scenes.map(sc=>sc.word);
    app.innerHTML=`${back()}<section class="finish-shell"><p class="finish-stars" aria-label="Three golden stars">✦ ✦ ✦</p>
      <p class="eyebrow">A story well explored</p><h1>What a lovely adventure!</h1>
      <p class="subtle">You finished <strong>${esc(st.titleEn)}</strong>.</p>
      <img class="finish-picture" src="${sceneImg(st,st.scenes[5])}" alt="The final illustrated page of ${esc(st.titleEn)}">
      <div class="paper-card"><h3>What this story teaches us</h3><p class="read-aloud" style="font-size:1.25rem;margin-top:9px">“${esc(st.moralEn)}”</p>
      <div class="learned-words" aria-label="Words from this adventure">${wordList.map(w=>`<span class="word-chip">${esc(w.toLowerCase())}</span>`).join('')}</div>
      <div class="finish-actions">${toButton('Replay this story','replay','light')}${toButton('Explore more fables →','library','forest')}</div>
      </div></section>`;scrollTop();
  }
  function renderSettings(){
    state.screen='settings';
    app.innerHTML=`${back()}<div class="settings-panel"><p class="eyebrow">A calm learning space</p><h1>Settings</h1>
      <div class="setting-line"><div><strong>Read-aloud audio</strong><p class="subtle">First four stories have source recordings. Later drafts use device speech when available.</p></div>${toButton(save.sound?'On':'Off','toggle-sound','light','toggle')}</div>
      <div class="setting-line"><div><strong>Gentle scene motion</strong><p class="subtle">Turn off small animations if you prefer still pages.</p></div>${toButton(save.reduceMotion?'Off':'On','toggle-motion','light','toggle')}</div>
      <div class="notice"><strong>Parents and reviewers</strong> This is an offline-first development preview. No adverts, accounts, analytics or payment processing are included. Progress is saved locally on this device. Eight chapters use concept art awaiting production illustration and recorded voice-over.</div>
      ${toButton('Return to the story library','library','forest')}</div>`;
  }
  function speak(text,clipKey) {
    if(!save.sound)return statusLive('Audio is switched off in Settings.');
    const synth=window.speechSynthesis;
    if(window._fableAudio){window._fableAudio.pause();window._fableAudio=null;}
    if(synth) synth.cancel();
    if(clipKey && !window.FABLEHOPS_WEB_LITE){
      const audio=new Audio(`assets/audio/${encodeURIComponent(clipKey)}.mp3`);
      window._fableAudio=audio;
      audio.play().catch(()=>speakTTS(text));
    } else speakTTS(text);
  }
  function speakTTS(text) {
    const synth=window.speechSynthesis;
    if(!synth||!window.SpeechSynthesisUtterance){statusLive('This device has no speech voice available. Read the text on screen.');return;}
    const utter=new SpeechSynthesisUtterance(String(text));
    utter.lang='en-US';utter.rate=.83;utter.pitch=1.08;
    const voices=synth.getVoices();
    utter.voice=voices.find(v=>/samantha|ava|jenny|zira|victoria|female/i.test(v.name)&&/en/i.test(v.lang)) || voices.find(v=>/en-(US|GB)/.test(v.lang)) || null;
    synth.speak(utter);
  }
  function eventAction(action){
    switch(action){
      case 'library':if(window.speechSynthesis)window.speechSynthesis.cancel();renderLibrary();break;
      case 'first':enterStory(book.stories[0].id);break;
      case 'jump-library':$('#library')?.scrollIntoView({behavior:'smooth'});break;
      case 'settings':renderSettings();break;
      case 'listen-read':speak(scene().narration,scene().narrationAudio);break;
      case 'begin-puzzle':enterPuzzle(true);scrollTop();break;
      case 'listen-clue':speak(scene().sentence.replace('{word}','a missing word'),null);break;
      case 'listen-word':speak(scene().word,scene().wordAudio);break;
      case 'hint':if(!state.solved&&state.puzzle.hint()){saveTiles();state.status='A helpful letter is in place.';renderPuzzle();}break;
      case 'clear':if(!state.solved){state.puzzle.clear();state.status='';saveTiles();renderPuzzle();}break;
      case 'check-word':checkWord();break;
      case 'advance':advance();break;
      case 'next-quiz':nextQuiz();break;
      case 'replay':enterStory(state.story.id,true);break;
      case 'toggle-sound':save.sound=!save.sound;persist();renderSettings();break;
      case 'toggle-motion':save.reduceMotion=!save.reduceMotion;document.body.classList.toggle('reduce-motion',save.reduceMotion);persist();renderSettings();break;
      default:console.warn('Unknown action',action);
    }
  }
  app.addEventListener('click',event=>{
    const opening=event.target.closest('[data-open]');
    if(opening){enterStory(opening.dataset.open);return;}
    const letter=event.target.closest('[data-tile]');
    if(letter){tapTile(Number(letter.dataset.tile));return;}
    const slot=event.target.closest('[data-slot]');
    if(slot){tapSlot(Number(slot.dataset.slot));return;}
    const answer=event.target.closest('[data-answer]');
    if(answer){chooseAnswer(Number(answer.dataset.answer));return;}
    const action=event.target.closest('[data-action]');
    if(action)eventAction(action.dataset.action);
  });
  $('#brand').addEventListener('click',()=>eventAction('library'));
  $('#settings').addEventListener('click',()=>eventAction('settings'));
  document.body.classList.toggle('reduce-motion',save.reduceMotion);
  if(errors.length){app.innerHTML='<div class="notice">Content schema validation failed: '+esc(errors.join('; '))+'</div>';console.error(errors);return;}
  // Exposes safe QA-only view of the state without allowing outside mutation of game data.
  if(new URLSearchParams(location.search).has('selftest')){
    app.innerHTML='<div id="test-output"></div>';
    const p=Core.freshChapter();Core.beginPuzzle(p);
    const passed= book.stories.length===12 && book.stories.every(s=>s.scenes.length===6) &&
      Core.routeForChapter(book.stories[0],p)==='puzzle' && !Core.canReadAgain(p);
    $('#test-output').textContent='FABLEHOPS DOM SMOKE: '+(passed?'PASS':'FAIL');
    document.documentElement.dataset.smoke=passed?'pass':'fail';
    return;
  }
  renderLibrary();
})();